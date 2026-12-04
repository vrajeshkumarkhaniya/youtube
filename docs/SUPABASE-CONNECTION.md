# Supabase connection — KathaWorld HQ

- Project: `kathaworld-hq`
- Region: `ap-northeast-1`
- Browser integration: Supabase JS v2.120.0 (pinned)
- Auth: email/password; no public sign-up UI
- Authorization: dashboard checks `profiles.role = owner`; PostgreSQL RLS remains authoritative
- Browser key: publishable key only; no service-role/secret key in frontend

## Local environment

The root `.env.local` supplies `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Vite is configured with `envDir: "../../"` so the dashboard workspace reads the repository-root env file.

## Database permissions

All public application tables have RLS enabled. `authenticated` has the necessary table-level privileges, but policies limit rows/actions to the owner. `profiles` is read-only from the client. `audit_logs` is read-only from the client.

Security helper functions are in the non-exposed `private` schema. `private.handle_new_user()` is callable by the trigger only; `private.is_owner()` is executable by authenticated users for policy evaluation.

## Remaining dashboard advisor

Supabase reports leaked-password protection as disabled. Enable it in the project's Auth password/security settings if the option is available on the current plan.
