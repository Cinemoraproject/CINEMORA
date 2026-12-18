import { NextRequest, NextResponse } from "next/server";
import { createClient } from "../../lib/supabase/server";

export const dynamic = "force-dynamic";

const WIKIDATA_API = "https://www.wikidata.org/w/api.php";
const USER_AGENT = "CINEMORA/1.0 (https://cinemora-omega.vercel.app/)";

async function requireAdmin() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { supabase: null, authorized: false };
  const { data, error: adminError } = await supabase.rpc("is_cinemora_admin");
  return { supabase, authorized: !adminError && data === true };
}

async function wikidata(params: Record<string, string>) {
  const url = new URL(WIKIDATA_API);
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
  const response = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": USER_AGENT },
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`Wikidata returned HTTP ${response.status}`);
  return response.json();
}

function claimIds(entity: any, property: string, limit = 30): string[] {
  return (entity?.claims?.[property] || [])
    .map((claim: any) => claim?.mainsnak?.datavalue?.value?.id)
    .filter((id: unknown): id is string => typeof id === "string" && /^Q\d+$/.test(id))
    .slice(0, limit);
}

function claimValue(entity: any, property: string): any {
  return entity?.claims?.[property]?.[0]?.mainsnak?.datavalue?.value;
}

function claimText(entity: any, property: string): string {
  const value = claimValue(entity, property);
  if (typeof value === "string") return value;
  return typeof value?.text === "string" ? value.text : "";
}

function label(entity: any): string {
  const labels = (entity?.labels || {}) as Record<string, { value?: string }>;
  return labels.en?.value || labels.bn?.value || Object.values(labels)[0]?.value || "";
}

function slugify(value: string, id: string) {
  const base = value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 150);
  return `${base || "wikidata-title"}-${id.toLowerCase()}`;
}

function classify(instanceIds: string[], genreNames: string[]) {
  const genres = genreNames.map((name) => name.toLowerCase());
  const isFilm = instanceIds.includes("Q11424");
  const isSeries = instanceIds.includes("Q5398426") || instanceIds.includes("Q581714");
  const isTvProgram = instanceIds.includes("Q15416");
  const isDocumentary = instanceIds.includes("Q93204") || genres.some((name) => name.includes("documentary"));
  const isAnime = instanceIds.includes("Q1107") || genres.some((name) => name.includes("anime"));

  if (isDocumentary) return { contentType: "Documentary", category: "Documentary" };
  if (isAnime && (isFilm || isSeries)) return { contentType: "Anime", category: "Anime" };
  if (isFilm && genres.some((name) => name.includes("drama"))) return { contentType: "Movie", category: "Drama" };
  if (isSeries && genres.some((name) => name.includes("drama"))) return { contentType: "Series", category: "Drama" };
  if (isFilm) return { contentType: "Movie", category: "Movies" };
  if (isSeries) return { contentType: "Series", category: "Series" };
  if (isTvProgram) return { contentType: "TV Show", category: "TV Shows" };
  return null;
}

function parseReleaseDate(entity: any) {
  const time = claimValue(entity, "P577")?.time;
  if (typeof time !== "string") return { date: null, year: null };
  const match = time.match(/^[+-](\d{4,})-(\d{2})-(\d{2})T/);
  if (!match) return { date: null, year: null };
  const year = Number(match[1]);
  if (!Number.isInteger(year) || year < 1888 || year > 2100) return { date: null, year: null };
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return { date: null, year };
  return { date: `${String(year).padStart(4, "0")}-${match[2]}-${match[3]}`, year };
}

export async function POST(request: NextRequest) {
  const { supabase, authorized } = await requireAdmin();
  if (!authorized || !supabase) {
    return NextResponse.json({ success: false, error: "Admin permission required." }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const id = typeof body.id === "string" ? body.id.trim() : "";
  if (!/^Q\d+$/.test(id)) {
    return NextResponse.json({ success: false, error: "A valid Wikidata ID is required." }, { status: 400 });
  }

  try {
    const existing = await supabase
      .from("contents")
      .select("id,title,status")
      .eq("metadata_source", "Wikidata")
      .eq("external_id", id)
      .maybeSingle();

    if (existing.error) throw new Error(existing.error.message);
    if (existing.data) {
      return NextResponse.json({
        success: false,
        duplicate: true,
        error: `Already imported as "${existing.data.title}" (${existing.data.status}).`,
        contentId: existing.data.id,
      }, { status: 409 });
    }

    const payload = await wikidata({
      action: "wbgetentities",
      ids: id,
      props: "labels|descriptions|claims",
      languages: "en|bn|ja|ko|zh|fr|es|ar|hi|ru",
      format: "json",
    });
    const entity = payload?.entities?.[id];
    if (!entity || entity.missing !== undefined) {
      return NextResponse.json({ success: false, error: "Wikidata record not found." }, { status: 404 });
    }

    const instanceIds = claimIds(entity, "P31", 20);
    const genreIds = claimIds(entity, "P136", 15);
    const linkedIds = Array.from(new Set([
      ...instanceIds,
      ...genreIds,
      ...claimIds(entity, "P495", 10),
      ...claimIds(entity, "P364", 1),
      ...claimIds(entity, "P2936", 15),
      ...claimIds(entity, "P57", 10),
      ...claimIds(entity, "P161", 20),
    ])).slice(0, 80);

    const linkedPayload = linkedIds.length ? await wikidata({
      action: "wbgetentities",
      ids: linkedIds.join("|"),
      props: "labels|claims",
      languages: "en|bn",
      format: "json",
    }) : { entities: {} };
    const linked = linkedPayload?.entities || {};
    const names = (property: string) => claimIds(entity, property, 20)
      .map((linkedId) => label(linked[linkedId]))
      .filter(Boolean);
    const genres = names("P136");
    const kind = classify(instanceIds, genres);
    if (!kind) {
      return NextResponse.json({
        success: false,
        error: "This Wikidata record is not confidently identified as a supported film, series, TV show, anime, drama, or documentary. Use manual metadata review instead.",
      }, { status: 422 });
    }

    const title = label(entity);
    if (!title) return NextResponse.json({ success: false, error: "Wikidata record has no usable title." }, { status: 422 });

    const countries = claimIds(entity, "P495", 10).map((countryId) => {
      const country = linked[countryId];
      const code = claimText(country, "P297").toUpperCase();
      return /^[A-Z]{2}$/.test(code) ? code : "";
    }).filter(Boolean);

    const originalLanguageId = claimIds(entity, "P364", 1)[0] || "";
    const originalLanguageEntity = originalLanguageId ? linked[originalLanguageId] : null;
    const originalLanguageCode = (claimText(originalLanguageEntity, "P218") || claimText(originalLanguageEntity, "P219")).toLowerCase();
    const originalLanguage = /^[a-z]{2,3}$/.test(originalLanguageCode) ? originalLanguageCode : null;
    const spokenLanguages = claimIds(entity, "P2936", 15).map((languageId) => {
      const language = linked[languageId];
      return (claimText(language, "P218") || claimText(language, "P219")).toLowerCase();
    }).filter((code) => /^[a-z]{2,3}$/.test(code));
    if (!spokenLanguages.length && originalLanguage) spokenLanguages.push(originalLanguage);

    const release = parseReleaseDate(entity);
    const originalTitle = claimText(entity, "P1476");
    const description = entity?.descriptions?.en?.value || entity?.descriptions?.bn?.value || null;
    const record = {
      title,
      slug: slugify(title, id),
      content_type: kind.contentType,
      category: kind.category,
      release_year: release.year,
      release_date: release.date,
      genre: genres.join(", ") || null,
      story: description,
      director: names("P57").join(", ") || null,
      cast_members: names("P161"),
      language: originalLanguageEntity ? label(originalLanguageEntity) : "English",
      original_title: originalTitle || title,
      original_language: originalLanguage,
      origin_country_codes: Array.from(new Set(countries)),
      spoken_languages: Array.from(new Set(spokenLanguages)),
      metadata_source: "Wikidata",
      external_id: id,
      metadata_source_url: `https://www.wikidata.org/wiki/${id}`,
      metadata_license: "CC0",
      metadata_attribution: "Wikidata contributors (CC0)",
      metadata_retrieved_at: new Date().toISOString(),
      auto_discovered: true,
      auto_publish_candidate: false,
      status: "pending",
    };

    const inserted = await supabase.from("contents").insert(record).select("id,title,slug,status,category,content_type").single();
    if (inserted.error) {
      if (inserted.error.code === "23505") {
        return NextResponse.json({ success: false, duplicate: true, error: "This Wikidata record or slug already exists." }, { status: 409 });
      }
      throw new Error(inserted.error.message);
    }

    return NextResponse.json({
      success: true,
      message: "Imported to Pending Approval. No artwork was copied and Auto-Publish was not enabled.",
      content: inserted.data,
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : "Catalog import failed.",
    }, { status: 502 });
  }
}
