-- DRAFT ONLY, after Connected V2 and V3. No hosted execution.
begin;
create table public.wg_moodboard_rate_windows (
 scope text not null check(scope in ('preauth','issue','redeem','revoke','upload','cleanup')),
 key_digest text not null check(key_digest ~ '^[0-9a-f]{64}$'),
 window_start timestamptz not null,
 hits integer not null check(hits between 1 and 1001),
 primary key(scope,key_digest,window_start)
);
create index wg_moodboard_rate_windows_expiry on public.wg_moodboard_rate_windows(window_start);
alter table public.wg_moodboard_rate_windows enable row level security;
revoke all on public.wg_moodboard_rate_windows from public,anon,authenticated;
grant select,insert,update,delete on public.wg_moodboard_rate_windows to service_role;
create function public.wg_moodboard_take_rate(p_scope text,p_digest text,p_max integer)
returns boolean language plpgsql security invoker set search_path='' as $$
declare n integer; w timestamptz:=date_trunc('minute',clock_timestamp());
begin
 if p_scope is null or p_scope not in ('preauth','issue','redeem','revoke','upload','cleanup') or p_digest is null or p_digest !~ '^[0-9a-f]{64}$' or p_max is null or p_max<1 or p_max>1000 then
 raise exception 'INVALID_RATE_INPUT' using errcode='22023'; end if;
 insert into public.wg_moodboard_rate_windows(scope,key_digest,window_start,hits) values(p_scope,p_digest,w,1)
 on conflict(scope,key_digest,window_start) do update set hits=least(public.wg_moodboard_rate_windows.hits+1,1001)
 returning hits into n;
 return n<=p_max;
end $$;
revoke all on function public.wg_moodboard_take_rate(text,text,integer) from public,anon,authenticated;
grant execute on function public.wg_moodboard_take_rate(text,text,integer) to service_role;
create function public.wg_moodboard_prune_rate_windows() returns bigint
language plpgsql security invoker set search_path='' as $$
declare n bigint;
begin
 delete from public.wg_moodboard_rate_windows where window_start < clock_timestamp()-interval '1 day';
 get diagnostics n=row_count; return n;
end $$;
revoke all on function public.wg_moodboard_prune_rate_windows() from public,anon,authenticated;
grant execute on function public.wg_moodboard_prune_rate_windows() to service_role;
commit;
