-- LAB DRAFT: extends V4. No hosted changes. Never mutate storage.objects directly.
begin;
alter table public.wg_moodboard_assets
 add column content_sha256 text check(content_sha256 ~ '^[a-f0-9]{64}$'),
 add column reconcile_after timestamptz not null default (clock_timestamp()+interval '15 minutes'),
 add column reconcile_lease uuid,
 add column reconcile_until timestamptz,
 add column reconcile_attempts integer not null default 0 check(reconcile_attempts>=0),
 add column reconcile_outcome text check(reconcile_outcome in ('missing','mismatch','legacy_digest_missing','unavailable','recovered','cleanup_retry','cleanup_blocked')),
 add constraint wg_moodboard_asset_reconcile_lease_pair check ((reconcile_lease is null)=(reconcile_until is null));
create index wg_moodboard_asset_reconcile_due on public.wg_moodboard_assets(reconcile_after,id) where status in ('pending','deleting');

-- Authenticated only sees limited metadata for own ready assets, not hashes or worker state.
grant select(path,owner_id,project_id,status) on public.wg_moodboard_assets to authenticated;
create policy wg_moodboard_ready_asset_owner on public.wg_moodboard_assets for select to authenticated
 using(status='ready' and owner_id=(select auth.uid()) and coalesce((select auth.jwt()->>'is_anonymous'),'false')<>'true');
drop policy wg_moodboard_storage_read on storage.objects;
create policy wg_moodboard_storage_read on storage.objects for select to authenticated using (
 bucket_id='wg-moodboard-private' and exists(
 select 1 from public.wg_moodboard_assets a where a.path=storage.objects.name
 and a.status='ready' and a.owner_id=(select auth.uid())));

-- New upload path commits the digest of server-normalized bytes before Storage I/O.
create function public.wg_moodboard_reserve_asset_v5(p_owner uuid,p_project uuid,p_id uuid,p_bytes integer,p_digest text)
 returns text language plpgsql security invoker set search_path='' as $$
declare dest text;
begin
 if p_digest is null or p_digest !~ '^[a-f0-9]{64}$' then raise exception 'INVALID_DIGEST' using errcode='22023'; end if;
 dest:=public.wg_moodboard_reserve_asset(p_owner,p_project,p_id,p_bytes);
 if dest is null then return null; end if;
 update public.wg_moodboard_assets set content_sha256=p_digest where id=p_id and project_id=p_project and owner_id=p_owner and status='pending';
 if not found then raise exception 'RESERVE_NOT_CONFIRMED'; end if;
 return dest;
end $$;

-- Bounded worker claim, row-level atomic, no DELETE or promotion.
create function public.wg_moodboard_claim_reconcile(p_limit integer,p_lease uuid)
 returns table(id uuid,owner_id uuid,project_id uuid,path text,status text,bytes integer,content_sha256 text)
 language plpgsql security invoker set search_path='' as $$
begin
 if p_limit is null or p_limit not between 1 and 20 or p_lease is null then raise exception 'INVALID_BATCH' using errcode='22023'; end if;
 return query with picked as (
 select a.id from public.wg_moodboard_assets a
 where a.status in ('pending','deleting') and a.reconcile_after<=clock_timestamp()
 and (a.reconcile_until is null or a.reconcile_until<=clock_timestamp())
 order by a.reconcile_after,a.id limit p_limit for update skip locked
 ), claimed as (
 update public.wg_moodboard_assets a set reconcile_lease=p_lease,reconcile_until=clock_timestamp()+interval '5 minutes',
 reconcile_attempts=least(a.reconcile_attempts,2147483646)+1
 from picked where a.id=picked.id returning a.id,a.owner_id,a.project_id,a.path,a.status,a.bytes,a.content_sha256
 ) select c.id,c.owner_id,c.project_id,c.path,c.status,c.bytes,c.content_sha256 from claimed c;
end $$;

create function public.wg_moodboard_defer_reconcile(p_id uuid,p_lease uuid,p_outcome text)
 returns boolean language plpgsql security invoker set search_path='' as $$
begin
 if p_lease is null or p_outcome is null or p_outcome not in ('missing','mismatch','legacy_digest_missing','unavailable','cleanup_retry','cleanup_blocked') then raise exception 'INVALID_OUTCOME' using errcode='22023'; end if;
 update public.wg_moodboard_assets a set reconcile_outcome=p_outcome,reconcile_lease=null,reconcile_until=null,
 reconcile_after=clock_timestamp()+case when p_outcome in ('mismatch','legacy_digest_missing','cleanup_blocked') then interval '1 day' else interval '1 hour' end
 where a.id=p_id and a.reconcile_lease=p_lease and a.reconcile_until>clock_timestamp() and a.status in ('pending','deleting');
 return found;
end $$;

-- A trusted worker downloads and hashes actual bytes. Size-only recovery is forbidden.
create function public.wg_moodboard_recover_pending(p_id uuid,p_lease uuid,p_digest text)
 returns boolean language plpgsql security invoker set search_path='' as $$
declare a public.wg_moodboard_assets%rowtype;
begin
 select * into a from public.wg_moodboard_assets where id=p_id;
 if not found then return false; end if;
 perform 1 from public.wg_moodboard_projects p where p.id=a.project_id and p.owner_id=a.owner_id for update;
 if not found then return false; end if;
 select * into a from public.wg_moodboard_assets where id=p_id for update;
 if not found or a.status<>'pending' or p_lease is null or a.reconcile_lease is distinct from p_lease or a.reconcile_until<=clock_timestamp()
 or p_digest is null or a.content_sha256 is distinct from p_digest then return false; end if;
 if not public.wg_moodboard_finalize_asset(a.owner_id,a.project_id,a.id) then return false; end if;
 update public.wg_moodboard_assets set reconcile_outcome='recovered',reconcile_lease=null,reconcile_until=null where id=a.id;
 return true;
end $$;

-- Recheck deletion intent and current reference immediately before Storage API retry.
create function public.wg_moodboard_reconcile_delete_path(p_id uuid,p_lease uuid)
 returns text language plpgsql security invoker set search_path='' as $$
declare a public.wg_moodboard_assets%rowtype; p public.wg_moodboard_projects%rowtype;
begin
 select * into a from public.wg_moodboard_assets where id=p_id;
 if not found then return null; end if;
 select * into p from public.wg_moodboard_projects where id=a.project_id and owner_id=a.owner_id for update;
 if not found then return null; end if;
 select * into a from public.wg_moodboard_assets where id=p_id for update;
 if not found or a.status<>'deleting' or p_lease is null or a.reconcile_lease is distinct from p_lease or a.reconcile_until<=clock_timestamp() then return null; end if;
 if exists(select 1 from jsonb_array_elements(p.content->'images') v where v->>'assetPath'=a.path) then return null; end if;
 return a.path;
end $$;

-- Preserve a retryable deletion intent and verify absence in the catalog.
create function public.wg_moodboard_reconcile_finish_delete(p_id uuid,p_lease uuid)
 returns boolean language plpgsql security invoker set search_path='' as $$
declare a public.wg_moodboard_assets%rowtype;
begin
 if public.wg_moodboard_reconcile_delete_path(p_id,p_lease) is null then return false; end if;
 select * into a from public.wg_moodboard_assets where id=p_id;
 return public.wg_moodboard_finish_asset_cleanup(a.owner_id,a.project_id,a.id);
end $$;

revoke all on function public.wg_moodboard_reserve_asset_v5(uuid,uuid,uuid,integer,text),public.wg_moodboard_claim_reconcile(integer,uuid),public.wg_moodboard_defer_reconcile(uuid,uuid,text),public.wg_moodboard_recover_pending(uuid,uuid,text),public.wg_moodboard_reconcile_delete_path(uuid,uuid),public.wg_moodboard_reconcile_finish_delete(uuid,uuid) from public,anon,authenticated;
grant execute on function public.wg_moodboard_reserve_asset_v5(uuid,uuid,uuid,integer,text),public.wg_moodboard_claim_reconcile(integer,uuid),public.wg_moodboard_defer_reconcile(uuid,uuid,text),public.wg_moodboard_recover_pending(uuid,uuid,text),public.wg_moodboard_reconcile_delete_path(uuid,uuid),public.wg_moodboard_reconcile_finish_delete(uuid,uuid) to service_role;
commit;
