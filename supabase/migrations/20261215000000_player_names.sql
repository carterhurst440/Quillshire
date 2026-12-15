-- Guest player names: 2–16 letters, digits, spaces, _ or -, and nothing rude.
-- The game filters names on the device too; this is the guard the device can't skip.
create or replace function private.name_ok(n text) returns boolean
language plpgsql immutable as $$
declare s text; w text;
  bad text[] := array['fuck','shit','cunt','bitch','dick','cock','pussy','fag','nigg','nigger','nigga','slut','whore','rape','porn','penis','vagina',
    'jizz','tits','boob','dildo','hitler','nazi','retard','twat','wank','bastard','asshole','molest','pedo','sex','horny','kys','killyourself'];
begin
  if n is null then return true; end if;
  if n !~ '^[A-Za-z0-9 _-]{2,16}$' then return false; end if;
  if lower(n) ~ 'k\W*k\W*k' then return false; end if;
  -- squash look-alikes and separators before checking
  s := translate(lower(n), '013457@$!|8 _-', 'oieastasiib');
  s := regexp_replace(s, '(.)\1+', '\1', 'g');
  foreach w in array bad loop
    if position(regexp_replace(w, '(.)\1+', '\1', 'g') in s) > 0 then return false; end if;
  end loop;
  return true;
end $$;

create or replace function private.check_profile_name() returns trigger
language plpgsql as $$
begin
  if new.display_name is distinct from old.display_name then
    new.display_name := nullif(btrim(regexp_replace(new.display_name, '\s+', ' ', 'g')), '');
    if not private.name_ok(new.display_name) then raise exception 'name not allowed'; end if;
  end if;
  return new;
end $$;
drop trigger if exists profiles_name_check on public.profiles;
create trigger profiles_name_check before update of display_name on public.profiles
  for each row execute function private.check_profile_name();
