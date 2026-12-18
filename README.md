# CINEMORA — A World of Stories

CINEMORA is a bilingual (English/Bangla) entertainment discovery and catalog platform built with **Next.js 14**, **React 18**, **TypeScript**, and **Supabase**. It is designed to help people discover movies, series, anime, dramas, TV shows, and documentaries from around the world.

> CINEMORA is a discovery/catalog product. It may display metadata, artwork, trailers, and playback/provider links only where CINEMORA has the right to use them. It does not grant rights to copyrighted films or series and must not host or link to unauthorized copies.

## Current application

- Dark cinematic CINEMORA homepage and English/Bangla interface toggle.
- Supabase-backed public catalog showing published content only.
- Search and category filters for Movies, Series, Anime, Drama, TV Shows, and Documentary.
- Search across title, story, genre, director, cast, and language.
- Content detail views with available metadata, poster/backdrop, cast, story, and trailer links.
- Series detail views with published seasons and episodes.
- Admin sign-in protected by Supabase Auth and the active CINEMORA admin registry.
- Admin content creation, editing, publishing, unpublishing, and deletion.
- Series season/episode management.
- Admin Discovery Review screen to run the free RSS scan/classifier, inspect article provenance, and ignore irrelevant news.
- Admin Artwork Review queue with Wikimedia Commons image search, per-file creator/source/license/attribution prefill, and explicit human approval before public display.
- Admin-only multilingual Wikidata lookup to find CC0 metadata records and prefill original titles, country/language codes, release year, genres, directors, cast, and source attribution for human review.
- Public country-of-origin and original/spoken-language filters, driven by verified catalog metadata.
- Supabase Edge Functions for authenticated RSS discovery, conservative news classification, and admin-only discovery review.
- GitHub Actions production-build check and Vercel deployment previews.

## Technology

- Next.js App Router, React, TypeScript
- Supabase Auth, Postgres, Row Level Security, and Edge Functions
- `@supabase/ssr` and `@supabase/supabase-js`
- Tailwind CSS
- GitHub Actions and Vercel

## Run locally

### Requirements

- Node.js 20 or later
- npm
- A Supabase project with the CINEMORA schema, Auth configuration, and policies

Create `.env.local` in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY
```

Use only the public/anonymous client key in browser-facing configuration. Never put a service-role key in a `NEXT_PUBLIC_*` variable or commit secrets.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

For a production build:

```bash
npm run build
npm start
```

## Deployment

The project is configured for Vercel. Set the public Supabase URL and anon/publishable key in the Vercel environment settings for the required environments. Keep service-role and provider secrets in server-side/Supabase secret storage only.

GitHub Actions runs a Next.js production build on pull requests and pushes to `main`. CI uses placeholder public Supabase values for compilation; a successful build is not a substitute for testing against the connected production Supabase project.

## Metadata and provider policy

CINEMORA uses a provider-independent approach and must not assume that any API or image is free for unrestricted reuse.

- **Wikidata** may be used for factual metadata under its applicable open-data terms. Follow its query-service usage policies, identify CINEMORA with a descriptive User-Agent, and keep queries bounded.
- **TVmaze** offers a public TV metadata API under CC BY-SA. Any use must provide attribution and comply with the ShareAlike requirements. Link back to the relevant TVmaze record where applicable.
- **Wikimedia Commons** media must be reviewed item-by-item. The admin artwork search reads file-level `imageinfo`/`extmetadata` fields and pre-fills the review form; incomplete metadata is flagged. Store the file's source page, creator, license, and required attribution; do not assume every image is public domain. Search results are never auto-approved, and the Commons file page and license terms must be checked by an admin before approval.
- **AniList is not enabled.** Its current API terms restrict competing services of the same nature and prohibit hoarding/mass collection. CINEMORA must not integrate it without explicit permission from AniList.
- TMDB/IMDb and other commercial providers may be added only after the required access and permissions are obtained.

Provider references:
- Wikidata entity search and entity data API: https://www.wikidata.org/w/api.php
- Wikidata data access: https://www.wikidata.org/wiki/Help:Data_access
- Wikidata query service policy: https://www.wikidata.org/wiki/Wikidata:SPARQL_query_service/API
- TVmaze API and licensing: https://www.tvmaze.com/api
- AniList API terms: https://docs.anilist.co/guide/terms-of-use

## Discovery pipeline status

The deployed RSS pipeline currently collects entertainment-industry articles from Variety Film, Variety TV, and Anime Corner. The classifier intentionally marks RSS articles as **news**, not verified catalog records. News items must not be published as movie/series records without matching them to a reliable metadata source and a human review.

The admin Discovery Review screen can list and ignore RSS articles and trigger the scan/classifier. It does not promote articles into the public catalog. Provider-backed metadata matching and verified catalog import remain planned. The catalog stores original titles, ISO country/language codes, metadata-source URLs, license and attribution notes. A separate `content_assets` table records each artwork file's source page, creator, license, attribution, and review status; the public catalog displays only approved artwork and shows its credit/source link. The current RSS discovery prototype must not be described as automatic catalog population.

## Database and migrations

The `supabase/migrations` directory contains incremental hardening migrations applied to the existing project. A separate `supabase/bootstrap/001_core_schema.sql` script now provides the baseline schema for a brand-new Supabase project. It is a fresh-project setup script only and must never be run against the existing production database.

The `supabase/functions` directory mirrors the deployed Edge Function source. Required secrets belong in Supabase Edge Function secrets, never in Git.

## Planned work — not yet completed

- Production-grade provider search/import and duplicate matching for licensed metadata sources.
- Deeper Wikimedia Commons license verification and an auditable evidence snapshot; the current search retrieves machine-readable file metadata but still requires a human to verify the Commons file page and license conditions.
- Broader provider-backed matching, duplicate detection, and verified import workflows (TVmaze requires CC BY-SA attribution/ShareAlike compliance).
- Richer multilingual country-of-origin and original-language discovery from additional providers.
- Legal pages, contact/reporting process, and a reviewed privacy/cookie policy.
- End-to-end runtime tests for Supabase Edge Functions and real production Auth/catalog flows.
- Complete baseline database migrations and operational backup/restore runbook.

These items are roadmap entries, not claims that the capabilities are already implemented.

## Security notes

- Keep service-role keys and other secrets server-side only.
- Preserve Row Level Security and admin-registry authorization.
- Use only authorized trailer, playback, and external provider links.
- Respect each metadata/image provider's terms, attribution, rate limits, and license conditions.
