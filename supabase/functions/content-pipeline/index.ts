import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function response(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return response({ success: false, error: "POST required" }, 405);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const publishableJson = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
    const secretJson = Deno.env.get("SUPABASE_SECRET_KEYS");
    const authHeader = req.headers.get("Authorization");

    if (!supabaseUrl || !publishableJson || !secretJson) {
      return response({ success: false, error: "Supabase environment configuration missing" }, 500);
    }
    if (!authHeader?.startsWith("Bearer ")) {
      return response({ success: false, error: "Authentication required" }, 401);
    }

    const publishableKey = JSON.parse(publishableJson).default;
    const secretKey = JSON.parse(secretJson).default;
    if (!publishableKey || !secretKey) {
      return response({ success: false, error: "Supabase API keys not configured" }, 500);
    }

    const userClient = createClient(supabaseUrl, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: authHeader } },
    });
    const token = authHeader.substring(7);
    const { data: userData, error: userError } = await userClient.auth.getUser(token);
    if (userError || !userData.user) {
      return response({ success: false, error: "Invalid login session" }, 401);
    }

    const { data: isAdmin, error: adminError } = await userClient.rpc("is_cinemora_admin");
    if (adminError || isAdmin !== true) {
      return response({ success: false, error: "Admin permission required" }, 403);
    }

    const adminClient = createClient(supabaseUrl, secretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const body = await req.json().catch(() => ({}));
    const action = typeof body.action === "string" ? body.action : "list";

    if (action === "list") {
      const status = body.status === "ignored" ? "ignored" : "new";
      const requestedLimit = Number(body.limit ?? 50);
      const limit = Math.min(Math.max(Number.isFinite(requestedLimit) ? Math.floor(requestedLimit) : 50, 1), 100);
      const { data: items, error } = await adminClient
        .from("discovered_items")
        .select("id,title,description,image_url,content_url,category,classification,confidence_score,filter_reason,is_catalog_candidate,review_status,metadata_json,published_at,discovered_at,discovery_sources(name,feed_url)")
        .eq("status", status)
        .order("discovered_at", { ascending: false })
        .limit(limit);
      if (error) return response({ success: false, error: "Discovery query failed", details: error.message }, 500);
      const normalized = (items ?? []).map((item: any) => ({
        ...item,
        source: item.discovery_sources,
        discovery_sources: undefined,
      }));
      return response({ success: true, service: "CINEMORA Content Pipeline", items: normalized, count: normalized.length });
    }

    if (action === "ignore") {
      const id = typeof body.id === "string" ? body.id : "";
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
        return response({ success: false, error: "A valid discovery item ID is required" }, 400);
      }
      const { data, error } = await adminClient
        .from("discovered_items")
        .update({ status: "ignored", review_status: "rejected", reviewed_at: new Date().toISOString() })
        .eq("id", id)
        .eq("status", "new")
        .select("id")
        .maybeSingle();
      if (error) return response({ success: false, error: "Could not update discovery item", details: error.message }, 500);
      if (!data) return response({ success: false, error: "Item not found or already reviewed" }, 404);
      return response({ success: true, id: data.id, status: "ignored" });
    }

    return response({ success: false, error: "Unsupported action" }, 400);
  } catch (error) {
    return response({
      success: false,
      error: error instanceof Error ? error.message : "Unexpected pipeline error",
    }, 500);
  }
});
