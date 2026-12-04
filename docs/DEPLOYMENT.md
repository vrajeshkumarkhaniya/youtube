# Deployment Runbook
1. Create Supabase development project.
2. Apply migrations with `supabase login`, `supabase link --project-ref ...`, `supabase db push`.
3. Deploy Vite dashboard to a suitable free static tier.
4. Deploy Express API to a compatible free Node tier.
5. Configure exact dashboard origin, HTTPS and `/health` checks.
6. Keep separate development and production environments.

Dashboard may later use `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (public key only). Never put service-role keys in frontend variables.

Free tiers can sleep or have changing limits. Persistent background workers and always-on AI are not guaranteed free. Keep Ollama local for zero-API-cost inference.
