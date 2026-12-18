begin;
create or replace function wg_moodboard_internal.save_project(p_id uuid,p_expected_revision bigint,p_name text,p_content jsonb)
returns setof public.wg_moodboard_projects language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid(); item jsonb; asset text;
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then return; end if;
 if p_expected_revision is null or p_expected_revision<1 or p_name is null or length(trim(p_name)) not between 1 and 120 then
  raise exception 'INVALID_INPUT' using errcode='22023'; end if;
 perform 1 from public.wg_moodboard_projects p where p.id=p_id and p.owner_id=actor and p.revision=p_expected_revision for update;
 if not found then return; end if;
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
    or not exists(select 1 from public.wg_moodboard_assets a where a.project_id=p_id and a.owner_id=actor and a.path=asset and a.status='ready')
   then raise exception 'INVALID_ASSET_REFERENCE' using errcode='22023'; end if;
  else
   if coalesce(item->>'url','') !~ '^https://' then raise exception 'INVALID_EXTERNAL_REFERENCE' using errcode='22023'; end if;
  end if;
 end loop;
 return query update public.wg_moodboard_projects p set name=trim(p_name),content=p_content
 where p.id=p_id and p.owner_id=actor and p.revision=p_expected_revision returning p.*;
end $$;

commit;
