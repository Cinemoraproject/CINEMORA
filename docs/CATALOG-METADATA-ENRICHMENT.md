# AniList and TVmaze metadata enrichment

## Edge Function
Deploy as `catalog-metadata-enrichment`. It accepts authenticated admin POST requests and supports `provider: "anilist"` or `provider: "tvmaze"`.

## Search
```json
{ "provider": "anilist", "action": "search", "title": "Frieren" }
```
or
```json
{ "provider": "tvmaze", "action": "search", "title": "Sherlock" }
```
Returns up to eight candidates. No candidate is automatically selected.

## Attach a selected match
```json
{ "provider": "anilist", "action": "attach", "provider_id": "154587", "discovery_item_id": "UUID" }
```
The function re-fetches the selected provider record server-side and only enriches a discovery row whose status is still `new`. Results are stored under `metadata_json.anilist` or `metadata_json.tvmaze`.

## Licensing and safety
- AniList GraphQL: https://docs.anilist.co/guide/graphql/ . This integration does not assert a data license; terms/reuse must be reviewed before public redistribution.
- TVmaze: https://www.tvmaze.com/api . The public API is CC BY-SA; attribution and ShareAlike compatibility must be honored.
- Artwork URLs are intentionally excluded. Poster/backdrop rights require a separate check.
- Every saved record remains pending human verification. This function does not publish content or enable Auto-Publish.
- Search and attach both require a valid Supabase user JWT and `is_cinemora_admin()`.
- Provider rate limits are respected by surfacing HTTP status and Retry-After; requests have a 12-second timeout.

## Required Supabase environment
Uses the same project secrets as the existing discovery functions: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEYS` (JSON object with `default`), and `SUPABASE_SERVICE_ROLE_KEY`.
