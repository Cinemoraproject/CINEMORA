
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
"Access-Control-Allow-Origin": "*",
"Access-Control-Allow-Headers":
"authorization, apikey, content-type, x-client-info",
"Access-Control-Allow-Methods": "POST, OPTIONS",
};

function response(data: unknown, status = 200) {
return new Response(JSON.stringify(data), {
status,
headers: { ...corsHeaders, "Content-Type": "application/json" },
});
}

Deno.serve(async (req: Request) => {
if (req.method === "OPTIONS") {
return new Response("ok", { headers: corsHeaders });
}

if (req.method !== "POST") {
return response({ success: false, error: "POST required" }, 405);
}

try {
const supabaseUrl = Deno.env.get("SUPABASE_URL");
const publishableJson = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
const secretJson = Deno.env.get("SUPABASE_SECRET_KEYS");
const authHeader = req.headers.get("Authorization");

if (!supabaseUrl || !publishableJson || !secretJson) {
return response({
success: false,
error: "Supabase environment configuration missing",
}, 500);
}

if (!authHeader?.startsWith("Bearer ")) {
return response({
success: false,
error: "Authentication required",
}, 401);
}

const publishableKeys = JSON.parse(publishableJson);
const secretKeys = JSON.parse(secretJson);

const publishableKey = publishableKeys.default;
const secretKey = secretKeys.default;

if (!publishableKey || !secretKey) {
return response({
success: false,
error: "Supabase API keys not configured",
}, 500);
}

// Verify the logged-in user.
const userClient = createClient(
supabaseUrl,
publishableKey,
{
auth: {
persistSession: false,
autoRefreshToken: false,
},
global: {
headers: { Authorization: authHeader },
},
},
);

const token = authHeader.substring(7);
const { data: userData, error: userError } =
await userClient.auth.getUser(token);

if (userError || !userData.user) {
return response({
success: false,
error: "Invalid login session",
}, 401);
}

// Verify CINEMORA administrator status.
const { data: isAdmin, error: adminError } =
await userClient.rpc("is_cinemora_admin");

if (adminError || isAdmin !== true) {
return response({
success: false,
error: "Admin permission required",
}, 403);
}

// Server-only client. Never expose this key to the browser.
const adminClient = createClient(
supabaseUrl,
secretKey,
{
auth: {
persistSession: false,
autoRefreshToken: false,
},
},
);

// Read only verified catalog candidates awaiting review.
const { data: candidates, error: queryError } =
await adminClient
.from("discovered_items")
.select(`
id,
title,
description,
image_url,
content_url,
category,
content_type,
classification,
confidence_score,
is_catalog_candidate,
review_status,
metadata_json,
discovered_at
`)
.eq("is_catalog_candidate", true)
.eq("review_status", "pending")
.order("discovered_at", { ascending: false })
.limit(50);

if (queryError) {
return response({
success: false,
error: "Candidate query failed",
details: queryError.message,
}, 500);
}

return response({
success: true,
service: "CINEMORA Content Pipeline",
version: "1.0",
admin_verified: true,
candidates_found: candidates?.length ?? 0,
candidates: candidates ?? [],
});

} catch (error) {
return response({
success: false,
error: error instanceof Error
? error.message
: "Unexpected pipeline error",
}, 500);
}
});
