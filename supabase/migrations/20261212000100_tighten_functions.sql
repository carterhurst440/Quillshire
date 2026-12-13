-- Security advisor fixes: the signup trigger function is not callable over the API,
-- and is_admin() lives in a private schema that the API does not expose.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create schema if not exists private;
grant usage on schema private to anon, authenticated;
create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;
revoke all on function private.is_admin() from public;
grant execute on function private.is_admin() to anon, authenticated;

drop policy if exists "admins write beats" on public.story_beats;
create policy "admins add beats" on public.story_beats for insert with check (private.is_admin());
create policy "admins edit beats" on public.story_beats for update using (private.is_admin()) with check (private.is_admin());
create policy "admins remove beats" on public.story_beats for delete using (private.is_admin());
drop function if exists public.is_admin();
