import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const TVMAZE_URL = "https://api.tvmaze.com";
const USER_AGENT = "CINEMORA-Metadata/1.0 (https://cinemora-omega.vercel.app/)";

function reply(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
function clean(value: unknown, max = 500): string {
  if (typeof value !== "string") return "";
  return value.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'").replace(/\s+/g, " ").trim().slice(0, max);
}
function validId(value: unknown): string {
  return typeof value === "string" && /^\d{1,12}$/.test(value) ? value : "";
}
async function requireAdmin(req: Request) {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publishableJson = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authHeader = req.headers.get("Authorization");
  if (!supabaseUrl || !publishableJson || !serviceKey) throw new Error("Supabase environment configuration missing");
  if (!authHeader?.startsWith("Bearer ")) throw new Response("Authentication required", { status: 401 });
  let publishableKey = "";
  try { publishableKey = JSON.parse(publishableJson).default || ""; } catch { /* handled below */ }
  if (!publishableKey) throw new Error("Supabase publishable key is not configured");
  const userClient = createClient(supabaseUrl, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: authHeader } },
  });
  const { data, error } = await userClient.auth.getUser(authHeader.slice(7));
  if (error || !data.user) throw new Response("Invalid login session", { status: 401 });
  const { data: isAdmin, error: adminError } = await userClient.rpc("is_cinemora_admin");
  if (adminError || isAdmin !== true) throw new Response("Admin permission required", { status: 403 });
  return createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
}
async function fetchJson(url: string) {
  const response = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, "Accept": "application/json" },
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) {
    const retry = response.headers.get("Retry-After");
    throw new Error(`TVmaze returned HTTP ${response.status}${retry ? `; retry after ${retry}s` : ""}`);
  }
  return await response.json();
}
function mapTVmaze(show: any) {
  return {
    provider_id: String(show.id),
    title: clean(show.name),
    type: clean(show.type, 60),
    language: clean(show.language, 60),
    genres: Array.isArray(show.genres) ? show.genres.slice(0, 20).map((x: unknown) => clean(x, 60)) : [],
    status: clean(show.status, 40),
    premiered: clean(show.premiered, 20) || null,
    ended: clean(show.ended, 20) || null,
    runtime_minutes: Number.isInteger(show.runtime) ? show.runtime : null,
    rating: Number.isFinite(show.rating?.average) ? show.rating.average : null,
    official_site: clean(show.officialSite, 500) || null,
    summary: clean(show.summary, 1200),
    network: clean(show.network?.name, 120) || clean(show.webChannel?.name, 120) || null,
    origin_country_code: clean(show.network?.country?.code || show.webChannel?.country?.code, 2).toUpperCase() || null,
    source_url: clean(show.url, 500),
  };
}
async function searchTVmaze(title: string) {
  const results = await fetchJson(`${TVMAZE_URL}/search/shows?q=${encodeURIComponent(title)}`);
  return (Array.isArray(results) ? results : []).slice(0, 8).map((entry: any) => mapTVmaze(entry.show));
}
async function getTVmaze(id: string) {
  return mapTVmaze(await fetchJson(`${TVMAZE_URL}/shows/${id}`));
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ success: false, error: "POST required" }, 405);
  try {
    const supabase = await requireAdmin(req);
    const parsedBody = await req.json().catch(() => ({}));
    const body = parsedBody && typeof parsedBody === "object" && !Array.isArray(parsedBody)
      ? parsedBody as Record<string, unknown>
      : {};
    if (body.provider !== "tvmaze") {
      return reply({ success: false, error: "TVmaze is the only enabled provider. Anime metadata remains available through Wikidata while AniList usage permissions are reviewed." }, 400);
    }
    const action = body.action === undefined ? "search" : body.action;
    if (action !== "search" && action !== "preview" && action !== "attach") {
      return reply({ success: false, error: "action must be search, preview or attach" }, 400);
    }
    if (action === "search") {
      const title = clean(body.title, 180);
      if (title.length < 2) return reply({ success: false, error: "Enter a title with at least 2 characters" }, 400);
      const candidates = await searchTVmaze(title);
      return reply({ success: true, provider: "tvmaze", candidates, count: candidates.length, auto_selected: false,
        artwork_imported: false, note: "Choose the exact match manually; artwork rights are reviewed separately." });
    }

    const id = validId(body.provider_id);
    if (!id) return reply({ success: false, error: "A numeric TVmaze provider_id is required" }, 400);
    const metadata = await getTVmaze(id);
    if (action === "preview") {
      return reply({ success: true, provider: "tvmaze", metadata,
        note: "Preview only. Review metadata and CC BY-SA obligations before saving." });
    }

    const discoveryId = typeof body.discovery_item_id === "string" ? body.discovery_item_id : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(discoveryId)) {
      return reply({ success: false, error: "A valid discovery_item_id is required" }, 400);
    }
    const { data: item, error: itemError } = await supabase.from("discovered_items")
      .select("id,metadata_json,status").eq("id", discoveryId).maybeSingle();
    if (itemError) return reply({ success: false, error: "Could not read discovery item" }, 500);
    if (!item) return reply({ success: false, error: "Discovery item not found" }, 404);
    if (item.status !== "new") return reply({ success: false, error: "Only new, unreviewed discovery items can receive enrichment" }, 409);

    const saved = {
      ...metadata,
      provider: "tvmaze",
      source_provider: "TVmaze",
      license: "CC BY-SA 4.0",
      license_url: "https://creativecommons.org/licenses/by-sa/4.0/",
      attribution: "Data provided by TVmaze; link to TVmaze source record.",
      share_alike_required: true,
      license_review: "ShareAlike compatibility must be checked before redistribution.",
      retrieved_at: new Date().toISOString(),
      review_status: "pending",
      requires_human_verification: true,
      artwork_included: false,
      auto_publish_allowed: false,
    };
    const existing = item.metadata_json && typeof item.metadata_json === "object" ? item.metadata_json : {};
    const { data: updatedItem, error: saveError } = await supabase.from("discovered_items")
      .update({ metadata_json: { ...existing, tvmaze: saved } })
      .eq("id", discoveryId).eq("status", "new").select("id").maybeSingle();
    if (saveError) return reply({ success: false, error: "Could not save provider metadata" }, 500);
    if (!updatedItem) return reply({ success: false, error: "Discovery item was reviewed or changed before metadata could be saved" }, 409);
    return reply({ success: true, discovery_item_id: discoveryId, provider: "tvmaze", metadata: saved,
      note: "Saved for admin review only. No artwork or video was imported and nothing was published." });
  } catch (error) {
    if (error instanceof Response) return reply({ success: false, error: await error.text() }, error.status);
    return reply({ success: false, error: error instanceof Error ? error.message : "Unexpected metadata error" }, 500);
  }
});
