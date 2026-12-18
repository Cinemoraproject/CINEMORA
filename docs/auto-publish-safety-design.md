# Auto-Publish safety design

## Current state

The global configuration row is stored in `public.cinemora_settings`.
- `auto_publish_enabled` defaults to `false`.
- `auto_publish_min_confidence` defaults to `90` and is constrained to 90–100.
- Only authenticated CINEMORA admins can read or update the row.
- Anonymous access is revoked and RLS is enabled.

## Required publishing gate

The setting is configuration only until the catalog-candidate ingestion path is implemented. Do not enable automatic publishing based on RSS discovery.

Before any future publisher changes a catalog item to `published`, it must fail closed unless all of these are true:

1. The global setting exists and `auto_publish_enabled = true`.
2. The record is a verified catalog candidate, not an RSS/news article. `classification` must not be `news`, `unknown`, or `pending`.
3. Classifier confidence is at least `auto_publish_min_confidence`.
4. Required metadata is complete for the content type (at minimum title, content type, release year, description/story, original language, and source record URL/license/attribution).
5. Any artwork selected for public display has a matching approved `content_assets` record with source page, creator, license code, license URL, and attribution. An image URL alone is never sufficient.
6. The database gate writes an audit record and only updates the specific eligible item. Errors, missing settings, ambiguous metadata, and incomplete licensing must leave the item pending.

Manual admin review remains available at all times. Turning the setting off must stop subsequent automatic publishing immediately. Previously published titles are not automatically unpublished when the setting is disabled. An admin unpublishing a title places it on a per-title hold. If an approved primary poster loses approval or its license/source evidence changes, the title is returned to pending unless another fully approved primary poster remains.

## Current discovery behavior

The current RSS classifier deliberately marks feed entries as `news` and `is_catalog_candidate = false`. These entries must remain outside the public catalog regardless of the Auto-Publish setting. The database candidate flag defaults to false and no current RSS workflow sets it. A separate licensed metadata candidate source must verify metadata and populate the confidence/verification fields before a record can qualify.


## Rollout boundary

The database gate and admin settings panel are the foundation, not a complete discovery-to-catalog pipeline. No existing content is marked as an Auto-Publish candidate, and the RSS discovery workflow does not set the candidate flag. A provider-specific licensed catalog importer must be added and verified before the feature can automatically publish newly discovered titles.
