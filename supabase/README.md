# Supabase project assets

This directory contains the deployed CINEMORA Edge Function source and incremental database hardening migrations applied to the existing Supabase project.

## Database migrations

- Remove public-client TRUNCATE, REFERENCES, TRIGGER, and MAINTAIN privileges from `anon` and `authenticated`, including future tables.
- Restrict execution of `public.is_cinemora_admin()` to authenticated users and the service role.
- Replace hard-coded admin UUID checks with the active CINEMORA admin registry.
- Remove a duplicate published-content policy and limit public catalog read policies to the `anon` role. Admin users retain access through authenticated admin policies.

## Important migration limitation

These are **incremental migrations**, not a complete database bootstrap. They depend on the existing CINEMORA tables, columns, and `public.is_cinemora_admin()` function. The original production schema and earlier setup steps have not yet been reconstructed as baseline migrations. Do not apply this folder to a blank Supabase project until those baseline migrations are added.

## Edge Functions

The `functions/` directory mirrors the four deployed production Edge Functions:

- `discover-content` — RSS discovery; requires a valid user session and active CINEMORA admin authorization.
- `smart-classifier` — discovered-item classification; requires a valid user session and active CINEMORA admin authorization.
- `content-pipeline` — admin-only candidate review pipeline; performs its own user-session and admin checks (platform JWT verification is disabled for this function).
- `clever-worker` — readiness/status endpoint; platform JWT verification is enabled.

The function source files are mirrored from the deployed project. Leading whitespace was normalized for readable version control; runtime logic was otherwise retained.

## Production status

The four migrations in this folder have already been applied to the existing CINEMORA project and verified there. No secrets or API key values are stored in this repository. Required keys must remain in Supabase Edge Function secrets.
