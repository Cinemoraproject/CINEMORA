# Supabase project assets

This directory contains incremental database hardening migrations applied to the existing CINEMORA Supabase project.

## Migration scope

- Remove public-client TRUNCATE privileges from `anon` and `authenticated`, including future tables.
- Restrict execution of `public.is_cinemora_admin()` to authenticated users and the service role.
- Replace hard-coded admin UUID checks with the active CINEMORA admin registry.
- Remove a duplicate published-content policy and limit public catalog read policies to the `anon` role. Admin users retain access through authenticated admin policies.

## Important deployment note

These are **incremental migrations**, not a complete database bootstrap. They depend on the existing CINEMORA tables, columns, and `public.is_cinemora_admin()` function. The original production schema and earlier setup steps have not yet been reconstructed as baseline migrations. Do not apply this folder to a blank Supabase project until those baseline migrations are added.

## Edge Functions

The production project currently has four deployed Edge Functions: `discover-content`, `smart-classifier`, `content-pipeline`, and `clever-worker`. Their source files still need to be brought under version control before function deployments can be reproduced from this repository.

## Production status

The four migrations above have already been applied to the existing CINEMORA project and verified there. No secrets or API key values are stored in this repository.
