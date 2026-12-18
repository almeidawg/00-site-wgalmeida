-- DRAFT ONLY, after Connected V2/V3/rate. Storage bytes are changed ONLY via Storage API.
begin;
create table public.wg_moodboard_assets (
 id uuid primary key,
 project_id uuid not null references public.wg_moodboard_projects(id) on delete restrict,
 owner_id uuid not null references auth.users(id) on delete restrict,
 path text not null unique,
 status text not null check(status in ('pending','ready','deleting')),
 created_at timestamptz not null default clock_timestamp(),
 bytes integer not null check(bytes between 1 and 4194304),
 check(path=owner_id::text||'/'||project_id::text||'/'||id::text||'.webp')
);
create index wg_moodboard_assets_project_idx on public.wg_moodboard_assets(project_id,status);
alter table public.wg_moodboard_assets enable row level security;
revoke all on public.wg_moodboard_assets from public,anon,authenticated;
grant select,insert,update,delete on public.wg_moodboard_assets to service_role;
drop policy wg_moodboard_storage_insert on storage.objects;
drop policy wg_moodboard_storage_delete on storage.objects;

create function public.wg_moodboard_reserve_asset(p_owner uuid,p_project uuid,p_id uuid,p_bytes integer)
returns text language plpgsql security invoker set search_path='' as $$
declare p public.wg_moodboard_projects%rowtype; dest text;
begin
 select * into p from public.wg_moodboard_projects where id=p_project and owner_id=p_owner for update;
 if not found then return null; end if;
 if (select count(*) from public.wg_moodboard_assets where project_id=p_project)>=24 then raise exception 'ASSET_QUOTA' using errcode='P0001'; end if;
 dest:=p_owner::text||'/'||p_project::text||'/'||p_id::text||'.webp';
 insert into public.wg_moodboard_assets(id,project_id,owner_id,path,status,bytes) values(p_id,p_project,p_owner,dest,'pending',p_bytes);
 return dest;
end $$;
create function public.wg_moodboard_finalize_asset(p_owner uuid,p_project uuid,p_id uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
declare a public.wg_moodboard_assets%rowtype;
begin
 perform 1 from public.wg_moodboard_projects where id=p_project and owner_id=p_owner for update;
 if not found then return false; end if;
 select * into a from public.wg_moodboard_assets where id=p_id and project_id=p_project and owner_id=p_owner and status='pending' for update;
 if not found then return false; end if;
 if not exists(select 1 from storage.objects o where o.bucket_id='wg-moodboard-private' and o.name=a.path and (o.metadata->>'size')::bigint=a.bytes) then return false; end if;
 update public.wg_moodboard_assets set status='ready' where id=p_id;
 return true;
end $$;
create function public.wg_moodboard_claim_asset_cleanup(p_owner uuid,p_project uuid,p_id uuid)
returns text language plpgsql security invoker set search_path='' as $$
declare p public.wg_moodboard_projects%rowtype; a public.wg_moodboard_assets%rowtype;
begin
 select * into p from public.wg_moodboard_projects where id=p_project and owner_id=p_owner for update;
 if not found then return null; end if;
 select * into a from public.wg_moodboard_assets where id=p_id and project_id=p_project and owner_id=p_owner for update;
 if not found or a.status not in ('ready','deleting') then return null; end if;
 if exists(select 1 from jsonb_array_elements(p.content->'images') v where v->>'assetPath'=a.path) then return null; end if;
 if a.status='ready' and a.created_at>clock_timestamp()-interval '10 minutes' then return null; end if;
 update public.wg_moodboard_assets set status='deleting' where id=p_id;
 return a.path;
end $$;
create function public.wg_moodboard_finish_asset_cleanup(p_owner uuid,p_project uuid,p_id uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
declare a public.wg_moodboard_assets%rowtype;
begin
 perform 1 from public.wg_moodboard_projects where id=p_project and owner_id=p_owner for update;
 if not found then return false; end if;
 select * into a from public.wg_moodboard_assets where id=p_id and project_id=p_project and owner_id=p_owner and status='deleting' for update;
 if not found then return false; end if;
 if exists(select 1 from storage.objects o where o.bucket_id='wg-moodboard-private' and o.name=a.path) then return false; end if;
 delete from public.wg_moodboard_assets where id=p_id;
 return true;
end $$;
revoke all on function public.wg_moodboard_reserve_asset(uuid,uuid,uuid,integer),public.wg_moodboard_finalize_asset(uuid,uuid,uuid),public.wg_moodboard_claim_asset_cleanup(uuid,uuid,uuid),public.wg_moodboard_finish_asset_cleanup(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.wg_moodboard_reserve_asset(uuid,uuid,uuid,integer),public.wg_moodboard_finalize_asset(uuid,uuid,uuid),public.wg_moodboard_claim_asset_cleanup(uuid,uuid,uuid),public.wg_moodboard_finish_asset_cleanup(uuid,uuid,uuid) to service_role;
commit;
