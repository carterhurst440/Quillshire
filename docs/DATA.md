# How Quillshire stores things

## Who is playing
Every visitor gets a Supabase account the moment they open the game, with no sign-up:
an **anonymous user**. Their saves and scores belong to that account. Later we can let a
player attach an email so the same account (and saves) works on another device.
An admin is a player whose `profiles.is_admin` is `true` (set it by hand in Supabase).

## Saving a story
- The game already keeps its whole story state as one JSON object: inventory, who you have
  talked to, which gates are open, which lands you have reached.
- There are **three slots**. Picking a slot when you step into the well decides which one you
  play. The save goes to the device first (instant, works offline) and to `save_slots` in the
  cloud a moment later.
- Each cloud save also carries a small `summary` (where you are, hearts, pigments, time) so
  the slot picker can show it without loading the whole save.
- When you pick a slot, the game uses whichever copy is newer: the device's or the cloud's.
- `version` is there so that when the save format changes, old saves can be upgraded.

## Arcade scores
- Every finished arcade run is sent to `submit_run()`, which records it in `arcade_runs`.
- `arcade_leaderboard` is each player's best run per arena, ranked. The homepage shows it.
- Players cannot write to `arcade_runs` directly. `submit_run()` does light sanity checks
  (score range, score vs round, one run per 15 s) for now.

## Cheating, later
A score sent by the browser can always be faked. The real fix is to run scoring on the
server: the game sends the moves or events, and a Supabase Edge Function replays them and
decides the score. That is the same engine we would need for live multiplayer, so the plan
is to build it once for both.

## Story content
`story_beats` is ready (admins write, everyone reads) for moving the lab's Plot and Story
Atlas into the database, so the game can read places, beats and dialog instead of having
them hard-coded.

## Creatures (one master list)
- `js/creatures.js` is the single master list of every creature: key, name, description, tip, tags,
  and (for Arcade) the round it first appears. Every page reads names and text from it; the Creatures
  book and the Sandbox build their lists from its tags.
- Tags say where a creature appears: `arcade`, `coop`, `sandbox`, `book`, `story` (Inkwood open world),
  `boss`, `vale`, `lobby`, `2d` (the old game at /play).
- The `creatures` table in Supabase mirrors it (public read). After any change to the file, run
  `node scripts/creatures-sql.js` and execute the SQL it prints so the table matches.
