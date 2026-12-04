# KathaWorld HQ — Owner setup

## 1. Supabase owner profile bootstrap

The existing owner account must have a row in `public.profiles` with role `owner`. Sign in to Supabase SQL Editor and run this using the exact email address of the workspace owner. This does not create an account or change its password.

```sql
insert into public.profiles (id, display_name, role)
select id, coalesce(raw_user_meta_data->>'display_name', 'KathaWorld Owner'), 'owner'::public.app_role
from auth.users
where lower(email) = lower('YOUR_SUPABASE_LOGIN_EMAIL')
on conflict (id) do update set role = 'owner';
```

Replace the placeholder with the email used for Supabase Auth. Keep owner access restricted to the intended account. Do not grant owner role to arbitrary users.

## 2. Local AI

Install Ollama from https://ollama.com and start it. Pull a model suitable for your PC, for example `ollama pull llama3.2`. Model size and speed depend on available RAM/VRAM. The API reads `OLLAMA_BASE_URL` and `OLLAMA_MODEL` from root `.env.local` (defaults: `http://127.0.0.1:11434` and `llama3.2`).

## 3. Start the project

From the project root in PowerShell:

```powershell
npm install
npm run dev
```

Dashboard: http://localhost:5173
API health: http://localhost:4000/health

## 4. Implemented in this build

- Supabase owner sign-in and protected owner workspace.
- Live reads from agents, projects, scripts, videos, meetings and approvals.
- Create projects and versioned script records.
- Create private video draft records.
- Create meeting notes/transcripts.
- Save research notes with a source/provenance field.
- Revision-bound approval requests require a SHA-256 checksum.
- Local Ollama status and non-streaming prompt endpoint.

## 5. Not yet activated / requires separate setup

- Actual image/video generation, lip-sync, TTS and FFmpeg render orchestration.
- Real-time multi-agent voice room and interruptible speaker queue.
- YouTube OAuth and private upload.
- Public publishing. No public publishing endpoint exists in this build.
- Telegram bot and automated trend collection.

These are not represented as working until their integrations are implemented and tested. Keep all video publishing manual.

## Security notes

- Only Supabase publishable key is used in the browser.
- Never put a Supabase service-role/secret key in any `VITE_*` variable.
- Owner access is enforced by Supabase RLS and the owner profile role.
- The local Ollama endpoint is intended for local development; do not expose it to the public internet.
