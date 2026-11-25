-- DRAFT ONLY. Requires staging review and canonical binding before migration.
begin;
create table public.wg_moodboard_projects (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 name text not null check (length(trim(name)) between 1 and 120),
 content jsonb not null check (jsonb_typeof(content) = 'object' and octet_length(content::text) <= 131072
   and content ?& array['colors','styles','materials','images']
   and jsonb_typeof(content->'colors') = 'array' and jsonb_array_length(content->'colors') <= 10
   and jsonb_typeof(content->'styles') = 'array' and jsonb_array_length(content->'styles') <= 3
   and jsonb_typeof(content->'materials') = 'array' and jsonb_array_length(content->'materials') <= 30
   and jsonb_typeof(content->'images') = 'array' and jsonb_array_length(content->'images') <= 12),
 revision bigint not null default 1 check (revision > 0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index wg_moodboard_projects_owner_idx on public.wg_moodboard_projects(owner_id,updated_at desc);
alter table public.wg_moodboard_projects enable row level security;
revoke all on public.wg_moodboard_projects from public,anon,authenticated;
grant select,delete on public.wg_moodboard_projects to authenticated;
grant insert(id,owner_id,name,content) on public.wg_moodboard_projects to authenticated;
grant update(name,content) on public.wg_moodboard_projects to authenticated;
grant all on public.wg_moodboard_projects to service_role;
create policy wg_moodboard_owner_select on public.wg_moodboard_projects for select to authenticated using ((select auth.uid())=owner_id);
create policy wg_moodboard_owner_insert on public.wg_moodboard_projects for insert to authenticated with check ((select auth.uid())=owner_id);
create policy wg_moodboard_owner_update on public.wg_moodboard_projects for update to authenticated using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);
create policy wg_moodboard_owner_delete on public.wg_moodboard_projects for delete to authenticated using ((select auth.uid())=owner_id);
create function public.wg_moodboard_revision_guard() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.owner_id <> old.owner_id or new.id <> old.id or new.created_at <> old.created_at then raise exception 'immutable identity'; end if;
 new.revision := old.revision + 1; new.updated_at := clock_timestamp(); return new;
end $$;
revoke all on function public.wg_moodboard_revision_guard() from public,anon,authenticated;
create trigger wg_moodboard_revision before update on public.wg_moodboard_projects for each row execute function public.wg_moodboard_revision_guard();
create table public.wg_moodboard_share_grants (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.wg_moodboard_projects(id) on delete cascade,
 token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
 project_revision bigint not null check (project_revision>0),
 expires_at timestamptz not null,
 created_at timestamptz not null default now(),
 revoked_at timestamptz,
 check (expires_at > created_at and expires_at <= created_at + interval '7 days')
);
create index wg_moodboard_share_project_idx on public.wg_moodboard_share_grants(project_id);
alter table public.wg_moodboard_share_grants enable row level security;
revoke all on public.wg_moodboard_share_grants from public,anon,authenticated;
grant all on public.wg_moodboard_share_grants to service_role;
-- Server-only redemption. Token is hashed by the server; never expose the hash via a client grant.
-- Bind to current revision: edits invalidate older links. No immutable historical snapshots.
create function public.wg_moodboard_redeem(p_hash text) returns table(project_id uuid,name text,content jsonb,revision bigint,expires_at timestamptz)
 language sql stable security invoker set search_path='' as $$
 select p.id,p.name,p.content,p.revision,g.expires_at
 from public.wg_moodboard_share_grants g join public.wg_moodboard_projects p on p.id=g.project_id
 where g.token_hash=p_hash and g.revoked_at is null and g.expires_at>now() and g.project_revision=p.revision
 $$;
revoke all on function public.wg_moodboard_redeem(text) from public,anon,authenticated;
grant execute on function public.wg_moodboard_redeem(text) to service_role;
-- Actual Supabase Storage catalog required in staging. No public bucket, no upsert;
-- keys are owner/project/random-file, and users may only read/write their own existing project.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values ('wg-moodboard-private','wg-moodboard-private',false,5242880,array['image/png','image/jpeg','image/webp']);
create policy wg_moodboard_storage_read on storage.objects for select to authenticated using (
 bucket_id='wg-moodboard-private' and (storage.foldername(storage.objects.name))[1]=(select auth.uid())::text
 and exists(select 1 from public.wg_moodboard_projects p where p.id::text=(storage.foldername(storage.objects.name))[2] and p.owner_id=(select auth.uid())));
create policy wg_moodboard_storage_insert on storage.objects for insert to authenticated with check (
 bucket_id='wg-moodboard-private' and (storage.foldername(storage.objects.name))[1]=(select auth.uid())::text
 and exists(select 1 from public.wg_moodboard_projects p where p.id::text=(storage.foldername(storage.objects.name))[2] and p.owner_id=(select auth.uid())));
create policy wg_moodboard_storage_delete on storage.objects for delete to authenticated using (
 bucket_id='wg-moodboard-private' and (storage.foldername(storage.objects.name))[1]=(select auth.uid())::text
 and exists(select 1 from public.wg_moodboard_projects p where p.id::text=(storage.foldername(storage.objects.name))[2] and p.owner_id=(select auth.uid())));
commit;
