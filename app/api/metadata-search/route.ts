import { NextRequest, NextResponse } from "next/server";
import { createClient } from "../../lib/supabase/server";

export const dynamic = "force-dynamic";

const WIKIDATA_API = "https://www.wikidata.org/w/api.php";
const USER_AGENT = "CINEMORA/1.0 (Wikidata metadata lookup)";

async function requireAdmin() {
  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return false;
  const { data: isAdmin, error: adminError } = await supabase.rpc("is_cinemora_admin");
  return !adminError && isAdmin === true;
}

async function wikidataRequest(params: Record<string, string>) {
  const url = new URL(WIKIDATA_API);
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
  const response = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": USER_AGENT },
    next: { revalidate: 3600 },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`Wikidata returned HTTP ${response.status}`);
  return response.json();
}

function claimIds(entity: any, property: string, limit = 20): string[] {
  return (entity?.claims?.[property] || [])
    .map((claim: any) => claim?.mainsnak?.datavalue?.value?.id)
    .filter((id: unknown): id is string => typeof id === "string" && /^Q\d+$/.test(id))
    .slice(0, limit);
}

function claimText(entity: any, property: string): string {
  const claim = entity?.claims?.[property]?.[0]?.mainsnak?.datavalue?.value;
  if (typeof claim === "string") return claim;
  return typeof claim?.text === "string" ? claim.text : "";
}

function entityLabel(entity: any): string {
  const labels = (entity?.labels || {}) as Record<string, { value?: string }>;
  return labels.en?.value
    || labels.bn?.value
    || Object.values(labels)[0]?.value
    || "";
}

export async function GET(request: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ success: false, error: "Admin permission required." }, { status: 403 });
  }

  const query = request.nextUrl.searchParams.get("q")?.trim() || "";
  const entityId = request.nextUrl.searchParams.get("id")?.trim() || "";

  try {
    if (entityId) {
      if (!/^Q\d+$/.test(entityId)) {
        return NextResponse.json({ success: false, error: "Invalid Wikidata entity ID." }, { status: 400 });
      }

      const detail = await wikidataRequest({
        action: "wbgetentities",
        ids: entityId,
        props: "labels|descriptions|claims",
        languages: "en|bn|ja|ko|zh|fr|es|ar|hi|ru",
        format: "json",
      });
      const entity = detail?.entities?.[entityId];
      if (!entity || entity.missing !== undefined) {
        return NextResponse.json({ success: false, error: "Wikidata record not found." }, { status: 404 });
      }

      const linkedIds = Array.from(new Set([
        ...claimIds(entity, "P495", 10),
        ...claimIds(entity, "P364", 1),
        ...claimIds(entity, "P2936", 10),
        ...claimIds(entity, "P57", 10),
        ...claimIds(entity, "P161", 15),
        ...claimIds(entity, "P136", 10),
      ])).slice(0, 50);
      const linked = linkedIds.length
        ? await wikidataRequest({
            action: "wbgetentities",
            ids: linkedIds.join("|"),
            props: "labels|claims",
            languages: "en|bn",
            format: "json",
          })
        : { entities: {} };
      const linkedEntities = linked?.entities || {};
      const countries = claimIds(entity, "P495", 10).map((id) => ({
        id,
        name: entityLabel(linkedEntities[id]),
        code: claimText(linkedEntities[id], "P297").toUpperCase(),
      }));
      const originalLanguageId = claimIds(entity, "P364", 1)[0] || "";
      const originalLanguageEntity = linkedEntities[originalLanguageId];
      const originalLanguage = {
        id: originalLanguageId,
        name: entityLabel(originalLanguageEntity),
        code: (claimText(originalLanguageEntity, "P218") || claimText(originalLanguageEntity, "P219")).toLowerCase(),
      };
      const spokenLanguages = claimIds(entity, "P2936", 20)
        .map((id) => {
          const languageEntity = linkedEntities[id];
          return {
            id,
            name: entityLabel(languageEntity),
            code: (claimText(languageEntity, "P218") || claimText(languageEntity, "P219")).toLowerCase(),
          };
        })
        .filter((language) => /^[a-z]{2,3}$/.test(language.code));
      if (!spokenLanguages.length && /^[a-z]{2,3}$/.test(originalLanguage.code)) {
        spokenLanguages.push(originalLanguage);
      }
      const labels = (property: string) => claimIds(entity, property, 20)
        .map((id) => entityLabel(linkedEntities[id]))
        .filter(Boolean);
      const publicationTime = entity?.claims?.P577?.[0]?.mainsnak?.datavalue?.value?.time || "";
      const yearMatch = typeof publicationTime === "string" ? publicationTime.match(/[+-](\d{4})-/) : null;

      return NextResponse.json({
        success: true,
        provider: "Wikidata",
        license: "CC0",
        attribution: "Wikidata contributors (CC0)",
        id: entityId,
        title: entityLabel(entity),
        description: entity?.descriptions?.en?.value || entity?.descriptions?.bn?.value || "",
        originalTitle: claimText(entity, "P1476") || entityLabel(entity),
        releaseYear: yearMatch ? Number(yearMatch[1]) : null,
        countries: countries.filter((country) => country.code),
        originalLanguage,
        spokenLanguages,
        directors: labels("P57"),
        cast: labels("P161"),
        genres: labels("P136"),
        commonsFile: claimText(entity, "P18"),
        sourceUrl: `https://www.wikidata.org/wiki/${entityId}`,
      });
    }

    if (query.length < 2 || query.length > 100) {
      return NextResponse.json({ success: false, error: "Enter a title between 2 and 100 characters." }, { status: 400 });
    }

    const requestedLanguage = request.nextUrl.searchParams.get("lang")?.toLowerCase() || "en";
    const supportedLanguages = ["en", "bn", "ja", "ko", "zh", "hi", "ar", "ru", "fr", "es"];
    const searchLanguage = supportedLanguages.includes(requestedLanguage) ? requestedLanguage : "en";
    const search = await wikidataRequest({
      action: "wbsearchentities",
      search: query,
      language: searchLanguage,
      uselang: searchLanguage,
      type: "item",
      limit: "10",
      format: "json",
    });
    const results = (search?.search || []).map((item: any) => ({
      id: item.id,
      label: item.label || item.id,
      description: item.description || "",
      sourceUrl: item.concepturi || `https://www.wikidata.org/wiki/${item.id}`,
    }));
    return NextResponse.json({ success: true, provider: "Wikidata", license: "CC0", results });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : "Metadata lookup failed.",
    }, { status: 502 });
  }
}
