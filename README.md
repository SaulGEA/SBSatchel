# Satchel 🎒
**The school organiser for the busy parent.** Screenshot a class WhatsApp group (or paste a school email) and Satchel finds every event, deadline and reminder, then puts them in one colour-coded, shareable family calendar.

Live: https://sb-satchel.vercel.app (add `?big` for presentation mode with a QR code)

## Features
- Drop-in screenshot / pasted text → AI extracts events, tasks and reminders with real dates ("next Friday" → 18 Dec)
- Public homepage demo (no login) plus a "try a sample chat" button that makes no API call
- Children with colours and emoji; events colour-coded per child
- Month and week calendar, day panel, drag events to reschedule, add items to any day
- Family sharing: invite by email, accept, and both people edit the same calendar
- Export to Google / Apple Calendar (.ics), share the list via WhatsApp
- Live "things untangled" counter

## Stack
Vite + React + TypeScript · Supabase (Auth, Postgres with RLS, Edge Functions) · Vercel · Claude (via the `scan` edge function)

## Supabase
- Tables: `children`, `scans`, `items`, `scan_counter`, `family_invites`, `family_members`, `inbound_tokens`
- Row-level security on every table. Family access uses `is_family_member()`; invites are accepted through the `accept_invite()` function
- Edge functions (`supabase/functions/`): `scan` (screenshot/text → structured items) and `inbound-email` (dormant: webhook for forwarded emails, needs an inbound email domain and an `INBOUND_SECRET`)

## Setup
1. `cp .env.example .env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (the legacy anon JWT; public by design)
2. Supabase → Edge Functions → Secrets: set `ANTHROPIC_API_KEY`
3. Supabase → Auth → URL Configuration: set the Site URL and redirect URL to your deployed domain
4. `npm i && npm run dev`
5. Vercel: import the repo and add the two `VITE_` env vars

## Known limits
- Reads what you give it; it does not connect to WhatsApp or an inbox
- Items can be moved, ticked off and deleted, but not yet edited
- The scan endpoint is open to anyone, so set a spend limit on the API key
