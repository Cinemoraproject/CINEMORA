# TVmaze metadata enrichment

## Admin Discovery Review
The Discovery Review screen supports TVmaze search and explicitly attaching one selected match to an unreviewed discovery item. Candidate selection is manual; results remain pending verification.

## Add Content form
The Add Content form includes a read-only TVmaze lookup:
1. Search for a TV show or series.
2. Select a candidate and preview the full provider record.
3. Selected fields are copied into the form only; the admin can edit them before saving.
4. Nothing is published automatically and no artwork, posters, backdrops, trailers, or video links are imported by this lookup.

The preview action does not write to the database. It requires an authenticated admin session and the `is_cinemora_admin()` RPC.

## Edge Function
Deploy as `catalog-metadata-enrichment`. It accepts authenticated admin POST requests with `provider: "tvmaze"`.

### Search
```json
{ "provider": "tvmaze", "action": "search", "title": "Sherlock" }
```
Returns up to eight candidates. No candidate is automatically selected.

### Preview a selected match (no database write)
```json
{ "provider": "tvmaze", "action": "preview", "provider_id": "169" }
```

### Attach a selected match to a discovery item
```json
{ "provider": "tvmaze", "action": "attach", "provider_id": "169", "discovery_item_id": "UUID" }
```
The function re-fetches the selected provider record server-side and only enriches a discovery row whose status is still `new`. Results are stored under `metadata_json.tvmaze`.

## Licensing and safety
- TVmaze public API: https://www.tvmaze.com/api . Data is CC BY-SA; attribution and ShareAlike compatibility must be honored.
- AniList integration is deliberately disabled pending clarification/permission. Its terms restrict use in competing, non-complementary anime list or tracker services; CINEMORA should not rely on its API until applicability is resolved. Anime metadata remains available through Wikidata.
- Artwork URLs are intentionally excluded. Poster/backdrop rights require a separate check.
- Every attached record remains pending human verification. This function does not publish content or enable Auto-Publish.
- Search, preview and attach require a valid Supabase user JWT and `is_cinemora_admin()`.
- Only discovery rows with `status = new` can be enriched.
- Provider requests have a 12-second timeout; HTTP errors and Retry-After hints are surfaced.
- Uses the existing Supabase Edge Function environment: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEYS` (JSON object with `default`), and the project's legacy `SUPABASE_SERVICE_ROLE_KEY` variable.
