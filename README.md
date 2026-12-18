# CINEMORA — A World of Stories

CINEMORA is a bilingual (English/Bangla) entertainment discovery website built with **Next.js 14**, **React 18**, and **Supabase**. Its goal is to help people discover movies, series, anime, dramas, TV shows, and documentaries from around the world.

> CINEMORA is a discovery and catalog platform. Add only content metadata, artwork, trailers, and playback/provider links that you are authorized to use. The project does not grant rights to copyrighted films or series and should not host unauthorized copies.

## Current application

The repository currently includes:

- Dark, cinematic CINEMORA homepage and English/Bangla language toggle.
- Supabase-backed public catalog for published titles.
- Search and category filters: Movies, Series, Anime, Drama, TV Shows, and Documentary.
- Content detail views with available metadata, artwork, and saved trailer links.
- Admin sign-in and protected management area.
- Admin content creation, editing, publishing, unpublishing, and deletion.
- Series management for seasons and episodes.
- GitHub Actions build check for pull requests and pushes to `main`.

The discovery automation has also been prototyped using Supabase Edge Functions and external RSS sources. Those function sources and their deployment configuration are not currently included in this Git repository, so they must be maintained separately.

## Technology

- Next.js 14 (App Router)
- React 18 and TypeScript
- Supabase Auth, Postgres, and `@supabase/ssr`
- Tailwind CSS
- GitHub Actions and Vercel deployment previews

## Run locally

### Requirements

- Node.js 20 or later
- npm
- A Supabase project with the CINEMORA database schema and access policies configured

### Environment variables

Create a `.env.local` file in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY
```

Use the public/anonymous client key only. **Never put a Supabase service-role key or other secret in a `NEXT_PUBLIC_*` variable or commit secrets to Git.**

### Install and start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

For a production build:

```bash
npm run build
npm start
```

## Deployment

The project is configured for a Next.js-compatible host such as Vercel. Configure the same Supabase public URL and anon/publishable key in the deployment environment. Keep production secrets in the host's secret/environment settings, not in source control.

GitHub Actions runs the production build on pull requests and pushes to `main`. The CI workflow uses placeholder public Supabase values for compilation; a successful CI build does not replace testing against the real Supabase project.

## Metadata, artwork, and licensing direction

CINEMORA is intended to use a provider-independent, multi-source metadata approach rather than relying on TMDB or IMDb. Potential sources include Wikidata, TVmaze, AniList, and Wikimedia Commons, subject to each provider's current terms, API limits, attribution rules, and image licenses. No provider should be treated as automatically free for every use.

Before enabling a source, verify its licensing and attribution requirements and record the source where appropriate. Do not scrape or republish artwork without permission. Optional commercial metadata providers may be integrated later only when the required access and permissions are in place.

## Planned work — not yet represented as completed features

- More complete multi-country and multilingual metadata coverage.
- Provider-aware metadata import, deduplication, and review workflows.
- Properly licensed artwork sourcing and attribution.
- Production review of database migrations, Row Level Security policies, backups, and operational monitoring.
- Legal pages and any required privacy, cookie, and content-reporting processes.

The list above describes direction, not a claim that these capabilities are already implemented.

## Security notes

- Keep Supabase service-role keys and other secrets server-side only.
- Preserve and test the admin authentication and database authorization policies.
- Review third-party provider terms before importing or displaying their data.
- Use only authorized trailer, playback, and external provider links.
