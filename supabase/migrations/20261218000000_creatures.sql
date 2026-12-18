-- the master creature list, mirrored from js/creatures.js (the file is the source; this table is kept in step with it)
create table if not exists public.creatures (
  key text primary key,
  name text not null,
  tags text[] not null default '{}',
  arcade_round int,
  description text not null default '',
  tip text not null default '',
  sort int not null default 0,
  updated_at timestamptz not null default now()
);
create index if not exists creatures_tags_idx on public.creatures using gin (tags);
alter table public.creatures enable row level security;
drop policy if exists "creatures are public" on public.creatures;
create policy "creatures are public" on public.creatures for select to anon, authenticated using (true);
grant select on public.creatures to anon, authenticated;
