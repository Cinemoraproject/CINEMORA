# CINEMORA Actor & Actress Profiles

## Data model
CINEMORA already has `people` and `content_cast` tables. This feature adds reviewed portrait fields to `people`:
- `profile_image_url`
- `profile_image_source_url`
- `profile_image_license`
- `profile_image_attribution`
- `profile_image_review_status` (`pending`, `approved`, `rejected`)

The migration is additive. Existing people and cast links are preserved.

## Admin workflow
1. In Add Content, search for an actor or actress by name.
2. Select a Wikidata person record. The API verifies the record is a human (Wikidata Q5).
3. If a Wikimedia Commons portrait exists, CINEMORA reads its license metadata. Only CC0, Public Domain, CC BY and CC BY-SA images without NC/ND restrictions are suggested for display.
4. Add the person and optional character name to the cast list.
5. Saving the content creates the person profile as pending and links it through `content_cast`.
6. In People & Cast, an admin reviews and publishes the profile. Portrait approval is a separate action, after checking the license and attribution.

## Public experience
- Published title details show linked actor cards with approved portraits where available.
- Selecting an actor opens `/people/[slug]`.
- The actor page lists only published movies/series linked through `content_cast`.
- A portrait is shown only when the profile is published and the portrait review state is approved.
- Legacy comma-separated cast names remain supported as text fallback.

## Licensing and safeguards
- Person facts are sourced from Wikidata (CC0).
- Portrait metadata is retrieved from Wikimedia Commons and displayed with the supplied attribution.
- NC/ND or unrecognized portrait licenses are not imported for public display.
- New person profiles remain pending; new portraits remain pending; no automatic publishing.
- Search endpoints require a signed-in CINEMORA admin session.
