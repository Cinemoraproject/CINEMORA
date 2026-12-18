
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
"Access-Control-Allow-Origin": "*",
"Access-Control-Allow-Headers":
"authorization, x-client-info, apikey, content-type",
"Access-Control-Allow-Methods": "POST, OPTIONS",
};

function classifyTopic(category: string | null) {
const value = (category || "").toLowerCase();

if (value.includes("anime")) return "anime";
if (value.includes("documentary")) return "documentary";
if (value.includes("drama")) return "drama";
if (value.includes("tv")) return "tv_show";
if (value.includes("series")) return "series";
if (value.includes("movie") || value.includes("film")) return "movie";

return "unknown";
}

function analyzeItem(item: any) {
const topic = classifyTopic(item.category);

const title = String(item.title || "").toLowerCase();
const description = String(item.description || "").toLowerCase();

const newsWords = [
"exclusive",
"interview",
"joins cast",
"boards",
"casting",
"trailer",
"first look",
"box office",
"announces",
"report",
"reveals",
"production",
"filming",
"review",
"news",
"festival",
];

const combinedText = `${title} ${description}`;

const matchedWords = newsWords.filter((word) =>
combinedText.includes(word)
);

// RSS entries are articles, not verified catalog records.
// Never publish them automatically as movies or series.
return {
classification: "news",
confidence_score: 95,
is_catalog_candidate: false,
filter_reason:
"RSS article detected. Topic: " + topic +
". Requires metadata verification before catalog entry.",
metadata_json: {
detected_topic: topic,
article_type: "rss_news",
matched_news_keywords: matchedWords,
requires_metadata_verification: true,
classifier_version: "2.0",
},
review_status: "pending",
filtered_at: new Date().toISOString(),
};
}



function analyzeItemV2(item: any) {
const title = String(item.title || "");
const description = String(item.description || "");
const text = (title + " " + description).toLowerCase();
const category = String(item.category || "").toLowerCase();

let topic = "unknown";

if (/anime|manga|isekai|shonen|shoujo/.test(text) || category.includes("anime")) {
topic = "anime";
} else if (/documentary|docuseries/.test(text) || category.includes("documentary")) {
topic = "documentary";
} else if (/season|episode|tv series|television series/.test(text) || category.includes("series")) {
topic = "series";
} else if (/movie|film|box office|cinema/.test(text) || category.includes("movie")) {
topic = "movie";
} else if (category.includes("tv")) {
topic = "tv_show";
} else if (category.includes("drama")) {
topic = "drama";
}

let format = "news_article";

if (/trailer|teaser|first look/.test(text)) format = "trailer_news";
else if (/release date|premiere date|coming soon/.test(text)) format = "release_news";
else if (/renewed|cancelled|canceled/.test(text)) format = "renewal_news";
else if (/cast|director|starring/.test(text)) format = "casting_news";
else if (/review|critics/.test(text)) format = "review";

const quotedTitle = title.match(/["“](.+?)["”]/);
const candidateTitle = quotedTitle ? quotedTitle[1] : null;

const dateMatch = text.match(
/\b(20\d{2})[-/](0?[1-9]|1[0-2])[-/](0?[1-9]|[12]\d|3[01])\b/
);

return {
classification: "news",
confidence_score: topic === "unknown" ? 35 : 65,
is_catalog_candidate: false,
filter_reason: "RSS news item; catalog details require verification.",
review_status: "pending",
metadata_json: {
classifier_version: "2.0",
cleaned_title: title,                                                                                                           detected_topic: topic,
detected_format: format,
candidate_title: candidateTitle,
detected_release_date: dateMatch ? dateMatch[0] : null,
requires_metadata_verification: true
}
};
}


function decodeNumericCodePoint(rawCode: string, radix: 10 | 16): string {
const codePoint = Number.parseInt(rawCode, radix);
if (!Number.isInteger(codePoint) || codePoint <= 0 || codePoint > 0x10ffff || (codePoint >= 0xd800 && codePoint <= 0xdfff)) return " ";
return String.fromCodePoint(codePoint);
}

function cleanHtml(value: string) {
return String(value || "")
.replace(/&#(\d+);/g, (_match, code) => decodeNumericCodePoint(code, 10))
.replace(/&#x([0-9a-f]+);/gi, (_match, code) => decodeNumericCodePoint(code, 16))
.replace(/&amp;/gi, "&")
.replace(/&quot;/gi, '"')
.replace(/&apos;|&#39;/gi, "'")
.replace(/&lt;/gi, "<")
.replace(/&gt;/gi, ">")
.replace(/&nbsp;/gi, " ")
.replace(/<[^>]*>/g, " ")
.replace(/\s+/g, " ")
.trim()
.slice(0, 5000);
}                                   
serve(async (req) => {
if (req.method === "OPTIONS") {
return new Response("ok", { headers: corsHeaders });
}

if (req.method !== "POST") {
return new Response(
JSON.stringify({
success: false,
error: "Only POST requests are allowed",
}),
{
status: 405,
headers: {
...corsHeaders,
"Content-Type": "application/json",
},
}
);
}

try {
const supabaseUrl = Deno.env.get("SUPABASE_URL");

const publishableJson = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
const authHeader = req.headers.get("Authorization");

if (!publishableJson) {
throw new Error("Supabase publishable key configuration is missing");
}

if (!authHeader?.startsWith("Bearer ")) {
return new Response(
JSON.stringify({ success: false, error: "Authentication required" }),
{ status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
);
}

const publishableKeys = JSON.parse(publishableJson);
const publishableKey = publishableKeys.default;

if (!publishableKey) {
throw new Error("Supabase publishable key is not configured");
}

const userClient = createClient(supabaseUrl, publishableKey, {
auth: { persistSession: false, autoRefreshToken: false },
global: { headers: { Authorization: authHeader } },
});

const token = authHeader.substring(7);
const { data: userData, error: userError } = await userClient.auth.getUser(token);

if (userError || !userData.user) {
return new Response(
JSON.stringify({ success: false, error: "Invalid login session" }),
{ status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
);
}

const { data: isAdmin, error: adminError } = await userClient.rpc("is_cinemora_admin");

if (adminError || isAdmin !== true) {
return new Response(
JSON.stringify({ success: false, error: "Admin permission required" }),
{ status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } },
);
}

const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

if (!supabaseUrl || !serviceKey) {
throw new Error("Missing Supabase environment configuration");
}

const supabase = createClient(supabaseUrl, serviceKey, {
auth: {
persistSession: false,
autoRefreshToken: false,
},
});

const body = await req.json().catch(() => ({}));
const requestedLimit = Number(body.limit || 50);
const limit = Math.min(
Math.max(requestedLimit, 1),
100
);

const { data: items, error: readError } = await supabase
.from("discovered_items")
.select(
"id, title, description, category, classification, status"
)
.eq("status", "new")
.eq("classification", "pending")
.limit(limit);

if (readError) {
throw new Error(
"Database read error: " + JSON.stringify(readError)
);
}

let processed = 0;
let failed = 0;
const results = [];

for (const item of items || []) {
try {


const cleanedTitle = cleanHtml(item.title || "");
const cleanedDescription = cleanHtml(item.description || "");
const analysis = analyzeItemV2({
...item,
title: cleanedTitle,
description: cleanedDescription,
});
const { error: updateError } = await supabase
.from("discovered_items")
.update({
title: cleanedTitle,
description: cleanedDescription,
...analysis,
})
.eq("id", item.id);

if (updateError) {
throw updateError;
}

processed++;

results.push({
title: cleanedTitle,
classification: analysis.classification,
topic: analysis.metadata_json.detected_topic,
confidence: analysis.confidence_score,
review_status: analysis.review_status,
});
} catch (error) {
failed++;

results.push({
title: item.title,
status: "failed",
error: String(error),
});
}
}

return new Response(
JSON.stringify({
success: true,
project: "CINEMORA",
service: "Smart Classifier",
version: "2.0",
itemsFound: items?.length || 0,
processed,
failed,
results,
}),
{
headers: {
...corsHeaders,
"Content-Type": "application/json",
},
}
);
} catch (error) {
return new Response(
JSON.stringify({
success: false,
error: String(error),
}),
{
status: 500,
headers: {
...corsHeaders,
"Content-Type": "application/json",
},
}
);
}
});
