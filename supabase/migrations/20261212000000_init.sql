-- Quillshire: first schema.
-- Players are Supabase auth users. Every visitor is signed in anonymously the first time
-- they open the game (no email needed); later they can attach an email to keep their saves
-- across devices. Admin is a flag on the profile.

-- ---------- profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text check (display_name is null or char_length(display_name) between 1 and 24),
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create policy "profiles are readable by everyone" on public.profiles
  for select using (true);
create policy "a player creates their own profile" on public.profiles
  for insert with check (auth.uid() = id and is_admin = false);
create policy "a player edits their own profile" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);
-- players may change their name, never their admin flag
revoke update on public.profiles from anon, authenticated;
grant update (display_name) on public.profiles to authenticated;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

-- make a profile row automatically for every new user (anonymous ones included)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- story saves: three slots per player ----------
-- `data` is the whole story state exactly as the game writes it (inventory, who you have
-- talked to, flags). `summary` is a small copy for the slot picker: where you are, hearts,
-- pigments, play time. `version` lets the game migrate old saves when the format changes.
create table if not exists public.save_slots (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  slot smallint not null check (slot between 1 and 3),
  data jsonb not null,
  summary jsonb not null default '{}'::jsonb,
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, slot)
);
alter table public.save_slots enable row level security;
create policy "a player reads their own saves" on public.save_slots
  for select using (auth.uid() = user_id);
create policy "a player writes their own saves" on public.save_slots
  for insert with check (auth.uid() = user_id);
create policy "a player updates their own saves" on public.save_slots
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "a player erases their own saves" on public.save_slots
  for delete using (auth.uid() = user_id);

-- ---------- arcade: every finished run, and a leaderboard ----------
create table if not exists public.arcade_runs (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  arena text not null check (arena ~ '^[a-z]{2,20}$'),
  score int not null check (score between 0 and 10000000),
  round int check (round between 0 and 10000),
  erased int check (erased between 0 and 1000000),
  created_at timestamptz not null default now()
);
create index if not exists arcade_runs_arena_score on public.arcade_runs (arena, score desc);
create index if not exists arcade_runs_user on public.arcade_runs (user_id, created_at desc);
alter table public.arcade_runs enable row level security;
create policy "runs are readable by everyone" on public.arcade_runs for select using (true);
-- no direct inserts: runs come in through submit_run(), which checks them first

create or replace function public.submit_run(p_arena text, p_score int, p_round int, p_erased int)
returns bigint language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); new_id bigint;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if p_arena !~ '^[a-z]{2,20}$' then raise exception 'unknown arena'; end if;
  -- light sanity checks for now; the real guard is moving scoring server-side later
  if p_score < 0 or p_score > 10000000 then raise exception 'score out of range'; end if;
  if p_round is not null and p_score > (p_round + 1) * 50000 then raise exception 'score too high for that round'; end if;
  if exists (select 1 from public.arcade_runs where user_id = uid and created_at > now() - interval '15 seconds') then
    raise exception 'too many runs, slow down';
  end if;
  insert into public.arcade_runs (user_id, arena, score, round, erased)
    values (uid, p_arena, p_score, p_round, p_erased) returning id into new_id;
  return new_id;
end $$;
revoke all on function public.submit_run(text, int, int, int) from public, anon;
grant execute on function public.submit_run(text, int, int, int) to authenticated;

-- each player's best run per arena, ranked
create or replace view public.arcade_leaderboard with (security_invoker = on) as
  select arena, user_id, display_name, best, round, achieved_at,
         rank() over (partition by arena order by best desc) as place
  from (
    select distinct on (r.arena, r.user_id)
      r.arena, r.user_id, coalesce(p.display_name, 'Wanderer') as display_name,
      r.score as best, r.round, r.created_at as achieved_at
    from public.arcade_runs r left join public.profiles p on p.id = r.user_id
    order by r.arena, r.user_id, r.score desc, r.created_at asc
  ) b;
grant select on public.arcade_leaderboard to anon, authenticated;

-- ---------- story content (authored by admins, read by the game) ----------
-- Starts empty. The plan is to move the lab's Story Atlas and Plot here so the game can
-- read places, beats and dialog from the database instead of hard-coding them.
create table if not exists public.story_beats (
  id text primary key,
  ord numeric not null,
  chapter text not null default '',
  land text not null default 'Quillshire',
  title text not null default '',
  place text not null default '',
  trigger text not null default '',
  needs text[] not null default '{}',
  gets text[] not null default '{}',
  happens text not null default '',
  kind text not null default 'main' check (kind in ('main','side','hidden')),
  status text not null default 'idea' check (status in ('built','part','plan','idea')),
  updated_at timestamptz not null default now()
);
alter table public.story_beats enable row level security;
create policy "beats are readable by everyone" on public.story_beats for select using (true);
create policy "admins write beats" on public.story_beats for all using (public.is_admin()) with check (public.is_admin());
