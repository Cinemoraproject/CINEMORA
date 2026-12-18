import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const WIKIDATA_API = "https://www.wikidata.org/w/api.php";
const USER_AGENT = "CINEMORA-MetadataBot/1.0 (https://cinemora-omega.vercel.app/)";

function reply(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
function clean(value: unknown, max = 240) {
  return typeof value === "string" ? value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "";
}
function entityId(value: any): string | null {
  const id = value?.mainsnak?.datavalue?.value?.id;
  return typeof id === "string" && /^Q\d+$/.test(id) ? id : null;
}
function claimString(value: any): string | null {
  const raw = value?.mainsnak?.datavalue?.value;
  if (typeof raw === "string") return raw;
  if (raw && typeof raw === "object" && typeof raw.text === "string") return raw.text;
  return null;
}
async function wikidataRequest(params: Record<string, string>) {
  const url = new URL(WIKIDATA_API);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  const response = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, "Accept": "application/json" },
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) {
    const retryAfter = response.headers.get("Retry-After");
    throw new Error(`Wikidata returned HTTP ${response.status}${retryAfter ? `; retry after ${retryAfter}s` : ""}`);
  }
  return await response.json();
}
async function requireAdmin(req: Request) {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publishableJson = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authHeader = req.headers.get("Authorization");
  if (!supabaseUrl || !publishableJson || !serviceKey) throw new Error("Supabase environment configuration missing");
  if (!authHeader?.startsWith("Bearer ")) throw new Response("Authentication required", { status: 401 });
  const publishableKey = JSON.parse(publishableJson).default;
  if (!publishableKey) throw new Error("Supabase publishable key is not configured");
  const userClient = createClient(supabaseUrl, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser(authHeader.slice(7));
  if (userError || !userData.user) throw new Response("Invalid login session", { status: 401 });
  const { data: isAdmin, error: adminError } = await userClient.rpc("is_cinemora_admin");
  if (adminError || isAdmin !== true) throw new Response("Admin permission required", { status: 403 });
  return createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ success: false, error: "POST required" }, 405);

  try {
    const supabase = await requireAdmin(req);
    const body = await req.json().catch(() => ({}));
    const action = body.action === "attach" ? "attach" : "search";
    const title = clean(body.title, 180);
    const language = /^[a-z-]{2,12}$/i.test(body.language || "") ? body.language : "en";

    if (action === "search") {
      if (title.length < 2) return reply({ success: false, error: "Enter a title with at least 2 characters" }, 400);
      const result = await wikidataRequest({
        action: "wbsearchentities", search: title, language, uselang: language,
        type: "item", limit: "8", format: "json", origin: "*",
      });
      const candidates = (result.search || []).map((item: any) => ({
        qid: item.id,
        label: clean(item.label),
        description: clean(item.description, 400),
        aliases: Array.isArray(item.aliases) ? item.aliases.slice(0, 5).map((x: any) => clean(x.value)) : [],
        source_url: `https://www.wikidata.org/wiki/${item.id}`,
        license: "CC0 1.0 (Wikidata structured data)",
      }));
      return reply({ success: true, provider: "Wikidata", candidates, count: candidates.length, auto_selected: false });
    }

    const discoveryId = typeof body.discovery_item_id === "string" ? body.discovery_item_id : "";
    const qid = typeof body.qid === "string" && /^Q\d+$/.test(body.qid) ? body.qid : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(discoveryId) || !qid) {
      return reply({ success: false, error: "A valid discovery_item_id and Wikidata QID are required" }, 400);
    }

    const { data: item, error: itemError } = await supabase
      .from("discovered_items").select("id,title,metadata_json,status").eq("id", discoveryId).maybeSingle();
    if (itemError) return reply({ success: false, error: "Could not read discovery item" }, 500);
    if (!item) return reply({ success: false, error: "Discovery item not found" }, 404);
    if (item.status !== "new") return reply({ success: false, error: "Only new, unreviewed discovery items can receive metadata enrichment" }, 409);

    const entityResponse = await wikidataRequest({
      action: "wbgetentities", ids: qid, props: "labels|descriptions|claims",
      languages: "en", format: "json", origin: "*",
    });
    const entity = entityResponse.entities?.[qid];
    if (!entity || entity.missing !== undefined) return reply({ success: false, error: "Wikidata entity not found" }, 404);

    const claims = entity.claims || {};
    const countryIds = (claims.P495 || []).map(entityId).filter(Boolean).slice(0, 5);
    const languageIds = (claims.P364 || []).map(entityId).filter(Boolean).slice(0, 5);
    const publicationDates = (claims.P577 || []).map((x: any) => x?.mainsnak?.datavalue?.value?.time).filter((x: any) => typeof x === "string").slice(0, 5);
    const originalTitles = (claims.P1476 || []).map(claimString).filter(Boolean).slice(0, 5);
    const relatedIds = [...new Set([...countryIds, ...languageIds])];
    let relatedEntities: Record<string, any> = {};
    if (relatedIds.length > 0) {
      const relatedResponse = await wikidataRequest({
        action: "wbgetentities", ids: relatedIds.join("|"), props: "labels",
        languages: "en|bn|ar", format: "json", origin: "*",
      });
      relatedEntities = relatedResponse.entities || {};
    }
    const toLocalizedRefs = (ids: string[]) => ids.map((id) => ({
      qid: id,
      labels: {
        en: clean(relatedEntities[id]?.labels?.en?.value),
        bn: clean(relatedEntities[id]?.labels?.bn?.value),
        ar: clean(relatedEntities[id]?.labels?.ar?.value),
      },
      source_url: `https://www.wikidata.org/wiki/${id}`,
    }));
    const label = clean(entity.labels?.en?.value) || qid;
    const description = clean(entity.descriptions?.en?.value, 500);
    const metadata = {
      qid, label, description,
      original_titles: originalTitles,
      publication_dates: publicationDates,
      origin_country_qids: countryIds,
      origin_countries: toLocalizedRefs(countryIds),
      original_language_qids: languageIds,
      original_languages: toLocalizedRefs(languageIds),
      source_provider: "Wikidata",
      source_url: `https://www.wikidata.org/wiki/${qid}`,
      license: "CC0 1.0",
      attribution: "Structured metadata from Wikidata (CC0 1.0).",
      retrieved_at: new Date().toISOString(),
      review_status: "pending",
      requires_human_verification: true,
      artwork_included: false,
    };
    const existing = item.metadata_json && typeof item.metadata_json === "object" ? item.metadata_json : {};
    const { error: saveError } = await supabase.from("discovered_items")
      .update({ metadata_json: { ...existing, wikidata: metadata } })
      .eq("id", discoveryId);
    if (saveError) return reply({ success: false, error: "Could not save Wikidata metadata", details: saveError.message }, 500);

    return reply({ success: true, discovery_item_id: discoveryId, wikidata: metadata, note: "Metadata saved for admin review only. No content or artwork was published." });
  } catch (error) {
    if (error instanceof Response) return reply({ success: false, error: await error.text() }, error.status);
    return reply({ success: false, error: error instanceof Error ? error.message : "Unexpected metadata enrichment error" }, 500);
  }
});
