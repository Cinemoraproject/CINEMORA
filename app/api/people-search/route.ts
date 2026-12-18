import { NextRequest, NextResponse } from "next/server";
import { createClient } from "../../lib/supabase/server";

export const dynamic = "force-dynamic";

const WIKIDATA_API = "https://www.wikidata.org/w/api.php";
const COMMONS_API = "https://commons.wikimedia.org/w/api.php";
const USER_AGENT = "CINEMORA/1.0 (actor profile metadata; https://cinemora-omega.vercel.app/)";

async function requireAdmin() {
  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return false;
  const { data: isAdmin, error: adminError } = await supabase.rpc("is_cinemora_admin");
  return !adminError && isAdmin === true;
}

async function getJson(url: URL) {
  const response = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": USER_AGENT },
    next: { revalidate: 3600 },
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error(`Metadata provider returned HTTP ${response.status}`);
  return response.json();
}

function wikidataUrl(params: Record<string, string>) {
  const url = new URL(WIKIDATA_API);
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
  return url;
}

function cleanText(value: unknown, max = 500): string {
  if (typeof value !== "string") return "";
  return value.replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"').replace(/&#39;/gi, "'")
    .replace(/&#(\d+);/g, (_match, n) => String.fromCodePoint(Number(n)))
    .replace(/\s+/g, " ").trim().slice(0, max);
}

function claimValues(entity: any, property: string): any[] {
  return (entity?.claims?.[property] || [])
    .map((claim: any) => claim?.mainsnak?.datavalue?.value)
    .filter((value: unknown) => value !== undefined && value !== null);
}

function claimEntityIds(entity: any, property: string, limit = 12): string[] {
  return claimValues(entity, property)
    .map((value: any) => value?.id)
    .filter((id: unknown): id is string => typeof id === "string" && /^Q\d+$/.test(id))
    .slice(0, limit);
}

function label(entity: any): string {
  const labels: Record<string, { value?: string }> = entity?.labels || {};
  return labels.en?.value || labels.bn?.value || Object.values(labels)[0]?.value || "";
}

function dateClaim(entity: any, property: string): string | null {
  const time = claimValues(entity, property)[0]?.time;
  if (typeof time !== "string") return null;
  const match = time.match(/^[+-](\d{4})-(\d{2})-(\d{2})T/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const candidate = new Date(Date.UTC(year, month - 1, day));
  if (candidate.getUTCFullYear() !== year || candidate.getUTCMonth() !== month - 1 || candidate.getUTCDate() !== day) return null;
  return `${match[1]}-${match[2]}-${match[3]}`;
}

function metadataValue(metadata: any, key: string): string {
  return cleanText(metadata?.[key]?.value, 1200);
}

async function getCommonsImage(filename: string) {
  if (!filename) return null;
  const url = new URL(COMMONS_API);
  url.search = new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    titles: `File:${filename}`,
    prop: "imageinfo",
    iiprop: "url|extmetadata",
    iiurlwidth: "480",
  }).toString();
  const data = await getJson(url);
  const page = data?.query?.pages?.[0];
  const image = page?.imageinfo?.[0];
  if (!image) return null;
  const ext = image.extmetadata || {};
  const license = metadataValue(ext, "LicenseShortName");
  const licenseUrl = metadataValue(ext, "LicenseUrl");
  const artist = metadataValue(ext, "Artist");
  const credit = metadataValue(ext, "Credit");
  const attribution = [artist, credit, license].filter(Boolean).join(" · ");
  const allowed = /^(CC0|Public domain|PD-|CC BY(?:-SA)?(?:\s|$))/i.test(license)
    && !/\b(?:NC|ND)\b/i.test(license);
  return {
    url: allowed ? (image.thumburl || image.url || null) : null,
    sourceUrl: image.descriptionurl || null,
    license: license || null,
    licenseUrl: licenseUrl || null,
    attribution: attribution || "Wikimedia Commons file; verify creator and license",
    allowedByPolicy: allowed,
    fileName: filename,
  };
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
        return NextResponse.json({ success: false, error: "Invalid Wikidata person ID." }, { status: 400 });
      }
      const data = await getJson(wikidataUrl({
        action: "wbgetentities",
        ids: entityId,
        props: "labels|descriptions|claims",
        languages: "en|bn|ja|ko|zh|fr|es|ar|hi|ru",
        format: "json",
      }));
      const entity = data?.entities?.[entityId];
      if (!entity || entity.missing !== undefined) {
        return NextResponse.json({ success: false, error: "Wikidata person not found." }, { status: 404 });
      }
      const instanceIds = claimEntityIds(entity, "P31", 30);
      if (!instanceIds.includes("Q5")) {
        return NextResponse.json({ success: false, error: "This Wikidata record is not identified as a human. Choose an actor or actress record." }, { status: 422 });
      }

      const filename = typeof claimValues(entity, "P18")[0] === "string" ? claimValues(entity, "P18")[0] : "";
      let image = null;
      if (filename) {
        try { image = await getCommonsImage(filename); }
        catch { image = null; }
      }

      return NextResponse.json({
        success: true,
        provider: "Wikidata",
        license: "CC0",
        attribution: "Wikidata contributors (CC0)",
        id: entityId,
        name: label(entity),
        description: cleanText(entity?.descriptions?.en?.value || entity?.descriptions?.bn?.value, 1800),
        birthDate: dateClaim(entity, "P569"),
        deathDate: dateClaim(entity, "P570"),
        occupations: claimEntityIds(entity, "P106", 12),
        sourceUrl: `https://www.wikidata.org/wiki/${entityId}`,
        profileImage: image,
        imageNote: image?.allowedByPolicy
          ? "A Wikimedia Commons image was found. Review the exact license and attribution before approving it."
          : filename
            ? "A Commons file exists, but its license is not on CINEMORA's automatic display allowlist. No image URL was imported."
            : "No Commons portrait is recorded for this person.",
      });
    }

    if (query.length < 2 || query.length > 100) {
      return NextResponse.json({ success: false, error: "Enter a person name between 2 and 100 characters." }, { status: 400 });
    }
    const data = await getJson(wikidataUrl({
      action: "wbsearchentities",
      search: query,
      language: "en",
      uselang: "en",
      type: "item",
      limit: "10",
      format: "json",
    }));
    const results = (data?.search || []).map((item: any) => ({
      id: item.id,
      label: cleanText(item.label || item.id, 180),
      description: cleanText(item.description || "", 300),
      sourceUrl: item.concepturi || `https://www.wikidata.org/wiki/${item.id}`,
    }));
    return NextResponse.json({ success: true, provider: "Wikidata", results });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : "People metadata lookup failed.",
    }, { status: 502 });
  }
}
