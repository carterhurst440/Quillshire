-- a quick death and a quick retry still count; only rapid-fire submits are refused
CREATE OR REPLACE FUNCTION public.submit_run(p_arena text, p_score integer, p_round integer, p_erased integer)
 RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare uid uuid := auth.uid(); new_id bigint;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if p_arena !~ '^[a-z]{2,20}$' then raise exception 'unknown arena'; end if;
  if p_score < 0 or p_score > 10000000 then raise exception 'score out of range'; end if;
  if p_round is not null and p_score > (p_round + 1) * 50000 then raise exception 'score too high for that round'; end if;
  if exists (select 1 from public.arcade_runs where user_id = uid and created_at > now() - interval '4 seconds') then
    raise exception 'too many runs, slow down';
  end if;
  insert into public.arcade_runs (user_id, arena, score, round, erased) values (uid, p_arena, p_score, p_round, p_erased) returning id into new_id;
  return new_id;
end $function$;
