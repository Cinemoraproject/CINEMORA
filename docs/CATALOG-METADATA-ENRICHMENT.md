# AniList and TVmaze metadata enrichment

## Admin Discovery Review
The Discovery Review screen supports searching either AniList or TVmaze and explicitly attaching one selected match to an unreviewed discovery item. Candidate selection is manual; results remain pending verification.

## Add Content form
The Add Content form also includes a read-only provider lookup:
1. Search for a title in AniList or TVmaze.
2. Select a candidate and preview the full provider record.
3. The selected fields are copied into the form only; the admin can edit them before saving.
4. Nothing is published automatically and no artwork, posters, backdrops, trailers, or video links are imported by this lookup.

The preview action does not write to the database. It requires an authenticated admin session and the `is_cinemora_admin()` RPC.

## Edge Function
Deploy as `catalog-metadata-enrichment`. It accepts authenticated admin POST requests and supports `provider: "anilist"` or `provider: "tvmaze"`.

### Search
```json
{ "provider": "anilist", "action": "search", "title": "Frieren" }
```
or
```json
{ "provider": "tvmaze", "action": "search", "title": "Sherlock" }
```
Returns up to eight candidates. No candidate is automatically selected.

### Preview a selected match (no database write)
```json
{ "provider": "anilist", "action": "preview", "provider_id": "154587" }
```

### Attach a selected match to a discovery item
```json
{ "provider": "anilist", "action": "attach", "provider_id": "154587", "discovery_item_id": "UUID" }
```
The function re-fetches the selected provider record server-side and only enriches a discovery row whose status is still `new`. Results are stored under `metadata_json.anilist` or `metadata_json.tvmaze`.

## Licensing and safety
- AniList GraphQL: https://docs.anilist.co/guide/graphql/ . This integration does not assert a data license; terms/reuse must be reviewed before public redistribution.
- TVmaze: https://www.tvmaze.com/api . The public API is CC BY-SA; attribution and ShareAlike compatibility must be honored.
- Artwork URLs are intentionally excluded. Poster/backdrop rights require a separate check.
- Every attached record remains pending human verification. This function does not publish content or enable Auto-Publish.
- Search, preview and attach require a valid Supabase user JWT and `is_cinemora_admin()`.
- Only discovery rows with `status = new` can be enriched.
- Provider requests have a 12-second timeout; HTTP errors and Retry-After hints are surfaced.
- Uses the existing Supabase Edge Function environment: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEYS` (JSON object with `default`), and the project's legacy `SUPABASE_SERVICE_ROLE_KEY` variable.
