-- every run ranked, not just each player's best
create or replace view public.arcade_run_board as
select r.id, r.arena, r.user_id, coalesce(p.display_name,'Wanderer') as display_name, r.score, r.round, r.created_at,
       rank() over (partition by r.arena order by r.score desc) as place
from public.arcade_runs r left join public.profiles p on p.id = r.user_id;
grant select on public.arcade_run_board to anon, authenticated;
