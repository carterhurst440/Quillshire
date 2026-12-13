-- How many Claude calls each player has used today. One drawing = about 4 calls.
create table if not exists public.ai_usage (
  user_id uuid not null references auth.users on delete cascade,
  day date not null default current_date,
  calls int not null default 0,
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;
create policy "a player sees their own usage" on public.ai_usage for select using (auth.uid() = user_id);

-- Takes one call from today's allowance; returns false when it is used up. Admins are unlimited.
create or replace function public.take_ai_call(p_limit int default 80) returns boolean
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); n int;
begin
  if uid is null then return false; end if;
  if private.is_admin() then return true; end if;
  insert into public.ai_usage (user_id, day, calls) values (uid, current_date, 1)
    on conflict (user_id, day) do update set calls = ai_usage.calls + 1
    returning calls into n;
  return n <= least(greatest(p_limit, 1), 80);
end $$;
revoke all on function public.take_ai_call(int) from public, anon;
grant execute on function public.take_ai_call(int) to authenticated;
