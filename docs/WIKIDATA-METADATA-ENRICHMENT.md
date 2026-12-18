# Wikidata metadata enrichment

CINEMORA's `wikidata-enrichment` Supabase Edge Function is an admin-only helper for matching a discovery article to a Wikidata entity. It enriches discovery metadata only; it does not create or publish catalog content.

## Authentication

Send a valid signed-in Supabase access token:

```http
Authorization: Bearer <supabase-access-token>
Content-Type: application/json
```

The function verifies the user session and requires `is_cinemora_admin() = true`.

## Search candidates

POST to `/functions/v1/wikidata-enrichment`:

```json
{
  "action": "search",
  "title": "One Piece",
  "language": "en"
}
```

The response contains up to eight candidate QIDs, labels, descriptions, aliases, source URLs and CC0 metadata licensing. Candidates are never selected automatically.

## Attach a reviewed candidate

After an administrator confirms the correct Wikidata entity, POST:

```json
{
  "action": "attach",
  "discovery_item_id": "<UUID of a new discovery item>",
  "qid": "Q<confirmed Wikidata item ID>"
}
```

The function fetches structured metadata and merges it into `discovered_items.metadata_json.wikidata`. It includes original-title claims, publication-date claims, country-of-origin and original-language entity IDs, plus English, Bangla and Arabic labels where Wikidata provides them.

Only items with `status = 'new'` can be enriched. The saved metadata is marked `pending` and `requires_human_verification = true`. No catalog item, poster, backdrop, or video is created or published.

## Attribution and limits

Wikidata structured data is CC0 1.0. The record stores its QID, source URL, license and retrieval time. Artwork is intentionally excluded: image files require separate per-file source and license verification. Requests use a descriptive User-Agent, a 12-second timeout, bounded search results, and surface Wikimedia's `Retry-After` hint when rate-limited.

## Deployment

Deploy only after the pull request is reviewed and merged, then test with an admin account against a non-production discovery item before enabling any UI integration.
