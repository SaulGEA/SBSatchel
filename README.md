# Satchel 🎒
The school organiser for the busy parent. Drop in a WhatsApp screenshot or paste an email; Satchel extracts events, tasks and reminders into a per-child colour-coded calendar.

Stack: Vite + React + TS, Supabase (auth, Postgres + RLS, storage, edge function `scan`), Vercel.

## Setup
1. `cp .env.example .env` and fill `VITE_SUPABASE_ANON_KEY` (legacy anon JWT from Supabase → Settings → API).
2. Supabase → Edge Functions → Secrets: set `ANTHROPIC_API_KEY` (used by the `scan` function).
3. `npm i && npm run dev`
4. Vercel: import repo, add the two `VITE_` env vars. Add the Vercel URL to Supabase → Auth → URL Configuration.
