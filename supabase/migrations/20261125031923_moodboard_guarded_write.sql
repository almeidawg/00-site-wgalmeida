-- Supplemental draft for Connected V2. Apply only to disposable lab until reviewed.
begin;
create schema wg_moodboard_internal;
revoke all on schema wg_moodboard_internal from public,anon,authenticated;
grant usage on schema wg_moodboard_internal to authenticated;
revoke update(name,content),delete on public.wg_moodboard_projects from authenticated;
drop policy wg_moodboard_owner_insert on public.wg_moodboard_projects;
create policy wg_moodboard_owner_insert on public.wg_moodboard_projects for insert to authenticated
with check ((select auth.uid())=owner_id and coalesce((select auth.jwt()->>'is_anonymous'),'false') <> 'true'
and content='{"colors":[],"styles":[],"materials":[],"images":[]}'::jsonb);

-- Private, narrow definer; exposed function is invoker, not definer.
-- All authorization is bound to verified JWT identity via auth.uid(), never caller supplied owner.
create function wg_moodboard_internal.save_project(p_id uuid,p_expected_revision bigint,p_name text,p_content jsonb)
returns setof public.wg_moodboard_projects language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid(); item jsonb; asset text;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then return; end if;
 if p_expected_revision is null or p_expected_revision<1 or p_name is null or length(trim(p_name)) not between 1 and 120 then
  raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 if not exists(select 1 from public.wg_moodboard_projects p where p.id=p_id and p.owner_id=actor and p.revision=p_expected_revision) then return; end if;
 if jsonb_typeof(p_content) is distinct from 'object' or octet_length(p_content::text)>131072
 or not (p_content ?& array['colors','styles','materials','images'])
 or jsonb_typeof(p_content->'images') is distinct from 'array' then
  raise exception 'INVALID_CONTENT' using errcode='22023'; end if;
 if jsonb_array_length(p_content->'images')>12 then raise exception 'INVALID_CONTENT' using errcode='22023'; end if;
 for item in select value from jsonb_array_elements(p_content->'images') loop
  if jsonb_typeof(item) is distinct from 'object' or item->>'priceKind' is distinct from 'reference' then
   raise exception 'INVALID_IMAGE_REFERENCE' using errcode='22023'; end if;
  if item ? 'assetPath' then
   asset:=item->>'assetPath';
   if asset is null or split_part(asset,'/',1)<>actor::text or split_part(asset,'/',2)<>p_id::text
    or split_part(asset,'/',3) !~ '^[a-zA-Z0-9_-]+\.(png|jpe?g|webp)$' or array_length(string_to_array(asset,'/'),1)<>3
    or not exists(select 1 from storage.objects o where o.bucket_id='wg-moodboard-private' and o.name=asset)
   then raise exception 'INVALID_ASSET_REFERENCE' using errcode='22023'; end if;
  else
   if coalesce(item->>'url','') !~ '^https://' then raise exception 'INVALID_EXTERNAL_REFERENCE' using errcode='22023'; end if;
  end if;
 end loop;
 return query update public.wg_moodboard_projects p set name=trim(p_name),content=p_content
 where p.id=p_id and p.owner_id=actor and p.revision=p_expected_revision returning p.*;
end $$;
revoke all on function wg_moodboard_internal.save_project(uuid,bigint,text,jsonb) from public,anon,authenticated;
grant execute on function wg_moodboard_internal.save_project(uuid,bigint,text,jsonb) to authenticated;
create function public.wg_moodboard_save(p_id uuid,p_expected_revision bigint,p_name text,p_content jsonb)
returns setof public.wg_moodboard_projects language sql security invoker set search_path='' as $$
 select * from wg_moodboard_internal.save_project(p_id,p_expected_revision,p_name,p_content)
$$;
revoke all on function public.wg_moodboard_save(uuid,bigint,text,jsonb) from public,anon,authenticated;
grant execute on function public.wg_moodboard_save(uuid,bigint,text,jsonb) to authenticated;

-- Serialize authenticated Storage insert with project deletion using a project row lock.
create function wg_moodboard_internal.can_attach(p_path text) returns boolean
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); found_id uuid;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or p_path is null
 or array_length(string_to_array(p_path,'/'),1)<>3 or split_part(p_path,'/',1)<>actor::text
 or split_part(p_path,'/',3) !~ '^[a-zA-Z0-9_-]+\.(png|jpe?g|webp)$' then return false; end if;
 select p.id into found_id from public.wg_moodboard_projects p
 where p.id::text=split_part(p_path,'/',2) and p.owner_id=actor for key share;
 return found_id is not null;
end $$;
revoke all on function wg_moodboard_internal.can_attach(text) from public,anon,authenticated;
grant execute on function wg_moodboard_internal.can_attach(text) to authenticated;
drop policy wg_moodboard_storage_insert on storage.objects;
create policy wg_moodboard_storage_insert on storage.objects for insert to authenticated
with check(bucket_id='wg-moodboard-private' and wg_moodboard_internal.can_attach(storage.objects.name));

-- Guard also covers service-role SQL delete and auth.users cascade.
create function wg_moodboard_internal.guard_project_delete() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from storage.objects o where o.bucket_id='wg-moodboard-private'
 and split_part(o.name,'/',1)=old.owner_id::text and split_part(o.name,'/',2)=old.id::text) then
 raise exception 'ASSETS_REMAIN' using errcode='P0001'; end if;
 return old;
end $$;
revoke all on function wg_moodboard_internal.guard_project_delete() from public,anon,authenticated;
create trigger wg_moodboard_guard_delete before delete on public.wg_moodboard_projects for each row execute function wg_moodboard_internal.guard_project_delete();
create function wg_moodboard_internal.delete_empty_project(p_id uuid,p_expected_revision bigint)
returns setof public.wg_moodboard_projects language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); found_id uuid;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then return; end if;
 select p.id into found_id from public.wg_moodboard_projects p where p.id=p_id and p.owner_id=actor and p.revision=p_expected_revision for update;
 if found_id is null then return; end if;
 return query delete from public.wg_moodboard_projects p where p.id=found_id and p.owner_id=actor returning p.*;
end $$;
revoke all on function wg_moodboard_internal.delete_empty_project(uuid,bigint) from public,anon,authenticated;
grant execute on function wg_moodboard_internal.delete_empty_project(uuid,bigint) to authenticated;
create function public.wg_moodboard_delete_empty(p_id uuid,p_expected_revision bigint)
returns setof public.wg_moodboard_projects language sql security invoker set search_path='' as $$
 select * from wg_moodboard_internal.delete_empty_project(p_id,p_expected_revision)
$$;
revoke all on function public.wg_moodboard_delete_empty(uuid,bigint) from public,anon,authenticated;
grant execute on function public.wg_moodboard_delete_empty(uuid,bigint) to authenticated;
commit;
