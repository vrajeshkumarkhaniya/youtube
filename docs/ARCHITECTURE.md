# Architecture
Owner -> React dashboard / future Telegram -> Express API -> verified authentication + RBAC -> central orchestrator -> Scripter, Researcher, Editor, PR Manager -> Supabase PostgreSQL/Storage -> future media workers -> QC -> private YouTube upload -> owner approval of exact revision -> public release.

## Phase 1 stack
React/Vite/TypeScript, Node/Express/TypeScript, Supabase PostgreSQL/Auth/Storage. No LLM calls in Phase 1. Ollama local inference is the planned free-first route for a later phase. Voice options will be evaluated from free/local Hindi TTS engines; separate male/female voices depend on engine availability.

## Agent responsibilities
- Scripter: Hindi story drafts, dialogue, scene plans and continuity.
- Researcher: source-backed trends, dates, confidence; never invent private competitor metrics.
- Editor: visuals, animation prompts, sound, edit and QC.
- PR Manager: calendar, channel strategy and reports.
- Orchestrator enforces permissions and routing; cannot impersonate owner.

## Cloud caveat
Free hosting may sleep, impose quotas or lack persistent workers. Cloud API cannot reach Ollama on your PC's localhost automatically. Keep the inference worker local unless a secure private connection is deliberately configured.

## Phase 1 excludes
Agent execution, paid APIs, voice rooms, Telegram bot, video generation, YouTube OAuth/upload/publish and analytics.
