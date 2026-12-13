# Quillshire: The Lost Pigment

A story game drawn in black ink. Static site, no build step.

- `/` — the homepage: links for playing, the sandbox and the Story Lab, plus arcade leaders
- `/play/` — the game (lobby → arcade arenas, or the well → story mode)
  - `/play/?go=sandbox&test=1` — the sandbox
  - `/play/?go=story|vale|city:capital|city:isle|…&test=1` — jump into a place
- `js/config.js` — public Supabase URL and publishable key
- `js/cloud.js` — sign-in, story save slots, arcade scores
- `supabase/migrations/` — the database schema
- `docs/DATA.md` — how saving and scores work

Deploys to Vercel from `main`.

## Setting up the database
1. In the Supabase project, run `supabase/migrations/20261212000000_init.sql` (SQL editor, or `supabase db push`).
2. Authentication → Sign In / Providers → turn on **Allow anonymous sign-ins**.
3. Put the project URL and publishable key in `js/config.js`.
4. To make yourself admin: `update profiles set is_admin = true where id = '<your user id>';`
