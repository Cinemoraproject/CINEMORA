# Supabase bootstrap

This folder contains the baseline schema for a **new, empty Supabase project**.

## Important

- Do **not** run `001_core_schema.sql` against CINEMORA production or any database that already has the schema.
- The live CINEMORA database is maintained by the timestamped incremental migrations in `supabase/migrations/`.
- This bootstrap is a setup artifact, not an incremental production migration.
- It creates the core tables used by the current application and discovery pipeline. Legacy tables from earlier prototypes are intentionally omitted.

## Fresh-project setup

1. Create a Supabase project on the free plan.
2. Open the SQL Editor and run `001_core_schema.sql` once.
3. Create the first user through Supabase Auth.
4. Copy that user's UUID from Authentication → Users.
5. In the SQL Editor, insert the first admin (replace the placeholder):

```sql
insert into public.admin_users (user_id, role, active)
values ('REPLACE_WITH_AUTH_USER_UUID'::uuid, 'super_admin', true);
```

6. Configure the web app with the public Supabase project URL and anon/publishable key.
7. Configure Edge Function secrets in Supabase. Never place service-role or secret keys in browser environment variables or Git.
8. Deploy the Edge Functions from `supabase/functions/` with the authentication settings documented in the root README.

The three RSS source records are inserted inactive? They are seeded active to match the existing free discovery setup. Review each source's current terms before changing or adding feeds.

## Security model

- Public visitors can read only published catalog records and published series seasons/episodes.
- Authenticated CINEMORA admins are checked through `public.is_cinemora_admin()`.
- Discovery tables have RLS enabled and no browser-role policies; Edge Functions access them with server-only credentials after verifying the admin session.
- Do not grant browser access to service-role keys.
