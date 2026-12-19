-- Moodboard Studio: link persistente curto (/moodboard/s/<codigo>).
-- Projeto alvo: xkvuhixxpfonfcwrvknm (canonico, WG Store + WGEasy). NAO usar o projeto legado ahlqzzkxuutwoepirpzr.
-- Aditiva e idempotente. Nao altera nem le nenhuma tabela existente.
-- Rollback: drop function public.get_moodboard_share(text); drop function public.increment_moodboard_views(text);
--           drop trigger moodboard_shares_rate_guard on public.moodboard_shares; drop function public.moodboard_shares_rate_guard();
--           drop table public.moodboard_shares;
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

create index if not exists moodboard_shares_created_at_idx on public.moodboard_shares (created_at);

alter table public.moodboard_shares enable row level security;

-- Visitante anonimo so CRIA. Nao lista, nao altera, nao apaga: leitura e por codigo, via funcao.
revoke all on public.moodboard_shares from anon, authenticated;
grant insert (share_id, project_name, client_name, colors, styles, images) on public.moodboard_shares to anon, authenticated;

drop policy if exists moodboard_shares_insert on public.moodboard_shares;
create policy moodboard_shares_insert on public.moodboard_shares
  for insert to anon, authenticated with check (views = 0 and likes = 0);

drop policy if exists moodboard_shares_select on public.moodboard_shares;

-- Disjuntor global contra abuso: no maximo 120 criacoes por minuto no projeto inteiro.
create or replace function public.moodboard_shares_rate_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- Serializa as criacoes: cada insercao espera a anterior confirmar, entao a contagem abaixo e exata.
  perform pg_advisory_xact_lock(hashtext('moodboard_shares_rate_guard'));
  if (select count(*) from public.moodboard_shares where created_at > now() - interval '1 minute') >= 120 then
    raise exception 'moodboard_shares_rate_limited' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.moodboard_shares_rate_guard() from public;

drop trigger if exists moodboard_shares_rate_guard on public.moodboard_shares;
create trigger moodboard_shares_rate_guard before insert on public.moodboard_shares
  for each row execute function public.moodboard_shares_rate_guard();

-- Leitura por codigo (10 caracteres aleatorios). Devolve so os campos publicos.
create or replace function public.get_moodboard_share(p_share_id text)
returns table (share_id text, project_name text, client_name text, colors jsonb, styles jsonb, images jsonb, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select s.share_id, s.project_name, s.client_name, s.colors, s.styles, s.images, s.created_at
  from public.moodboard_shares s
  where p_share_id ~ '^[a-z0-9]{10}$' and s.share_id = p_share_id;
$$;
revoke all on function public.get_moodboard_share(text) from public;
grant execute on function public.get_moodboard_share(text) to anon, authenticated;

create or replace function public.increment_moodboard_views(p_share_id text)
returns void language sql security definer set search_path = public as $$
  update public.moodboard_shares set views = views + 1
  where p_share_id ~ '^[a-z0-9]{10}$' and share_id = p_share_id;
$$;
revoke all on function public.increment_moodboard_views(text) from public;
grant execute on function public.increment_moodboard_views(text) to anon, authenticated;
