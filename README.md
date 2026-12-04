# KathaWorld HQ — Phase 1 (Free-first)

Owner-controlled workspace for the KathaWorld Hindi animation channel.

## Stack
- React + Vite + TypeScript dashboard
- Node.js + Express + TypeScript API
- Supabase PostgreSQL/Auth/Storage (free tier; current limits may change)
- Owner-only browser login through `@supabase/supabase-js` using the publishable key
- AI disabled in Phase 1; local Ollama is the planned no-API-cost option later
- FFmpeg for later video processing
- Free cloud hosting tiers where their current terms fit

## Run locally
Requires Node.js LTS and npm.
```bash
npm install
cp .env.example .env
npm run dev
```
Dashboard: http://localhost:5173 | API: http://localhost:4000/health

PowerShell: `Copy-Item .env.example .env` (the starter bundle also includes a root `.env.local` for the linked Supabase project).

## Database
Create a Supabase project and apply migrations:
```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```
The linked workspace is configured for the verified owner account. The dashboard signs in with email/password, reads the profile role, and refuses access unless it is `owner`. New users default to `member`; do not promote users based only on a client-provided email.

Only the Supabase project URL and publishable key are in `.env.local`. Never add a `service_role` or secret key to a `VITE_*` variable. RLS is still enforced by the database.

## Free-first constraints
Phase 1 makes no paid AI calls. Later, Ollama can run locally on the same PC as its worker. A cloud server cannot reach your PC's localhost automatically. Do not expose Ollama directly to the public internet. Free cloud tiers may sleep or impose quotas.
