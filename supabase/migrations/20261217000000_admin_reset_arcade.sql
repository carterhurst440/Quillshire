-- Admin-only leaderboard wipe. Deletes every arcade run (or one arena's) and returns how many went.
create or replace function public.admin_reset_arcade(p_arena text default null)
returns integer language plpgsql security definer set search_path = public as $$
declare n integer;
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  delete from public.arcade_runs where p_arena is null or arena = p_arena;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.admin_reset_arcade(text) from public, anon;
grant execute on function public.admin_reset_arcade(text) to authenticated;
