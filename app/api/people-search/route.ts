import { NextRequest, NextResponse } from "next/server";
import { createClient } from "../../lib/supabase/server";

export const dynamic = "force-dynamic";
const API = "https://www.wikidata.org/w/api.php";
const USER_AGENT = "CINEMORA/1.0 (https://cinemora-omega.vercel.app/)";

async function requireAdmin() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return false;
  const { data, error: adminError } = await supabase.rpc("is_cinemora_admin");
  return !adminError && data === true;
}

async function wikidata(params: Record<string, string>) {
  const url = new URL(API);
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
  const response = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": USER_AGENT },
    next: { revalidate: 3600 },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`Wikidata returned HTTP ${response.status}`);
  return response.json();
}

function claimIds(entity: any, property: string): string[] {
  return (entity?.claims?.[property] || [])
    .map((claim: any) => claim?.mainsnak?.datavalue?.value?.id)
    .filter((value: unknown): value is string => typeof value === "string" && /^Q\d+$/.test(value));
}

function claimValue(entity: any, property: string) {
  return entity?.claims?.[property]?.[0]?.mainsnak?.datavalue?.value;
}

function dateValue(entity: any, property: string): string | null {
  const value = claimValue(entity, property)?.time;
  if (typeof value !== "string") return null;
  const match = value.match(/^[+-](\d{4})-(\d{2})-(\d{2})T/);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : null;
}

export async function GET(request: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ success: false, error: "Admin permission required." }, { status: 403 });
  }

  const id = request.nextUrl.searchParams.get("id")?.trim() || "";
  const query = request.nextUrl.searchParams.get("q")?.trim() || "";
  try {
    if (id) {
      if (!/^Q\d+$/.test(id)) {
        return NextResponse.json({ success: false, error: "Invalid Wikidata person ID." }, { status: 400 });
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
        return NextResponse.json({ success: false, error: "Wikidata person not found." }, { status: 404 });
      }
      const labels = (entity.labels || {}) as Record<string, { value?: string }>;
      const descriptions = (entity.descriptions || {}) as Record<string, { value?: string }>;
      const name = labels.en?.value || labels.bn?.value || Object.values(labels)[0]?.value || id;
      const description = descriptions.en?.value || descriptions.bn?.value || "";
      const imageFile = claimValue(entity, "P18");
      return NextResponse.json({
        success: true,
        provider: "Wikidata",
        license: "CC0",
        attribution: "Wikidata contributors (CC0)",
        id,
        name,
        description,
        birthDate: dateValue(entity, "P569"),
        deathDate: dateValue(entity, "P570"),
        imageFile: typeof imageFile === "string" ? imageFile : "",
        isHuman: claimIds(entity, "P31").includes("Q5"),
        occupations: claimIds(entity, "P106").slice(0, 8),
        sourceUrl: `https://www.wikidata.org/wiki/${id}`,
      }, { headers: { "Cache-Control": "private, max-age=300" } });
    }

    if (query.length < 2 || query.length > 100) {
      return NextResponse.json({ success: false, error: "Enter a name between 2 and 100 characters." }, { status: 400 });
    }
    const payload = await wikidata({
      action: "wbsearchentities",
      search: query,
      language: request.nextUrl.searchParams.get("lang") || "en",
      uselang: request.nextUrl.searchParams.get("lang") || "en",
      type: "item",
      limit: "10",
      format: "json",
    });
    const results = (payload?.search || []).map((item: any) => ({
      id: item.id,
      label: item.label || item.id,
      description: item.description || "",
      sourceUrl: item.concepturi || `https://www.wikidata.org/wiki/${item.id}`,
    })).filter((item: any) => /^Q\d+$/.test(item.id));
    return NextResponse.json({ success: true, provider: "Wikidata", license: "CC0", results });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : "Person lookup failed.",
    }, { status: 502 });
  }
}
