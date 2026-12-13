-- Sound Studio: uploaded sounds with non-destructive edits, and the slots the game plays them in.
-- Applied to the Quillshire project on 2026-12-13 (see the slot list there for the seeded keys).
create table if not exists public.sounds (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  path text not null unique,
  mime text not null default 'audio/mpeg',
  bytes int not null default 0 check (bytes >= 0 and bytes <= 52428800),
  duration real not null default 0,
  trim_start real not null default 0 check (trim_start >= 0),
  trim_end real check (trim_end is null or trim_end > trim_start),
  volume real not null default 1 check (volume >= 0 and volume <= 2),
  fade_in real not null default 0 check (fade_in >= 0 and fade_in <= 30),
  fade_out real not null default 0 check (fade_out >= 0 and fade_out <= 30),
  loop boolean not null default false,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.sounds enable row level security;
create policy "sounds are readable by everyone" on public.sounds for select using (true);
create policy "admins add sounds" on public.sounds for insert with check (private.is_admin());
create policy "admins edit sounds" on public.sounds for update using (private.is_admin()) with check (private.is_admin());
create policy "admins remove sounds" on public.sounds for delete using (private.is_admin());

create table if not exists public.sound_slots (
  key text primary key check (key ~ '^[a-z]+:[a-z0-9_]+$'),
  grp text not null,
  label text not null,
  description text not null default '',
  ord int not null default 0,
  sound_id uuid references public.sounds on delete set null,
  updated_at timestamptz not null default now()
);
create index if not exists sound_slots_sound on public.sound_slots (sound_id);
alter table public.sound_slots enable row level security;
create policy "slots are readable by everyone" on public.sound_slots for select using (true);
create policy "admins add slots" on public.sound_slots for insert with check (private.is_admin());
create policy "admins edit slots" on public.sound_slots for update using (private.is_admin()) with check (private.is_admin());
create policy "admins remove slots" on public.sound_slots for delete using (private.is_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sounds','sounds',true,52428800,array['audio/mpeg','audio/mp3','audio/wav','audio/x-wav','audio/wave','audio/ogg','audio/webm','audio/mp4','audio/aac','audio/x-m4a','audio/flac'])
on conflict (id) do update set public=excluded.public, file_size_limit=excluded.file_size_limit, allowed_mime_types=excluded.allowed_mime_types;
create policy "admins upload sounds" on storage.objects for insert to authenticated with check (bucket_id='sounds' and private.is_admin());
create policy "admins replace sounds" on storage.objects for update to authenticated using (bucket_id='sounds' and private.is_admin()) with check (bucket_id='sounds' and private.is_admin());
create policy "admins delete sounds" on storage.objects for delete to authenticated using (bucket_id='sounds' and private.is_admin());
-- Slot rows (themes per land, combat, ink & items, dialog & UI, world) were inserted at apply time.
