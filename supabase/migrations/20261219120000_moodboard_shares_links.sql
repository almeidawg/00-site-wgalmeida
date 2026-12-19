-- Moodboard Studio: link persistente curto (/moodboard/s/<codigo>).
-- STATUS: PREPARADA, NAO APLICADA. Exige gate do owner (banco de producao do site).
-- Rollback: drop function public.increment_moodboard_views(text); drop table public.moodboard_shares;
-- Sem dado pessoal: so nome do projeto, estilos, cores e referencias publicas (ids de oferta ou URLs https).

create table if not exists public.moodboard_shares (
  share_id     text primary key check (share_id ~ '^[a-z0-9]{10}$'),
  project_name text not null check (char_length(project_name) between 1 and 120),
  client_name  text not null default 'Visitante' check (char_length(client_name) <= 120),
  colors       jsonb not null default '[]'::jsonb check (jsonb_typeof(colors) = 'array' and jsonb_array_length(colors) <= 10),
  styles       jsonb not null default '[]'::jsonb check (jsonb_typeof(styles) = 'array' and jsonb_array_length(styles) <= 3),
  images       jsonb not null default '[]'::jsonb check (jsonb_typeof(images) = 'array' and jsonb_array_length(images) <= 24 and pg_column_size(images) <= 20000),
  views        integer not null default 0,
  likes        integer not null default 0,
  created_at   timestamptz not null default now()
);

alter table public.moodboard_shares enable row level security;

-- Visitante anonimo cria e le por codigo; nao altera nem apaga.
drop policy if exists moodboard_shares_insert on public.moodboard_shares;
create policy moodboard_shares_insert on public.moodboard_shares
  for insert to anon, authenticated with check (views = 0 and likes = 0);

drop policy if exists moodboard_shares_select on public.moodboard_shares;
create policy moodboard_shares_select on public.moodboard_shares
  for select to anon, authenticated using (true);

revoke update, delete on public.moodboard_shares from anon, authenticated;

create or replace function public.increment_moodboard_views(p_share_id text)
returns void language sql security definer set search_path = public as $$
  update public.moodboard_shares set views = views + 1 where share_id = p_share_id;
$$;
revoke all on function public.increment_moodboard_views(text) from public;
grant execute on function public.increment_moodboard_views(text) to anon, authenticated;
