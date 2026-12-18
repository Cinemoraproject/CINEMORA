
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { XMLParser } from "npm:fast-xml-parser@4.5.3";

const corsHeaders = {
"Access-Control-Allow-Origin": "*",
"Access-Control-Allow-Headers":
"authorization, x-client-info, apikey, content-type",
"Access-Control-Allow-Methods": "POST, OPTIONS",
};

const allowedHosts = [
"variety.com",
"www.variety.com",
"animenewsnetwork.com",
"www.animenewsnetwork.com",
"animecorner.me",
"www.animecorner.me",
];

const parser = new XMLParser({
ignoreAttributes: false,
attributeNamePrefix: "@_",
textNodeName: "#text",
trimValues: true,
});

function errorMessage(error: unknown): string {
if (error instanceof Error) return error.message;

if (typeof error === "string") return error;

try {
return JSON.stringify(error);
} catch {
return "Unknown error";
}
}

function asArray(value: any): any[] {
if (!value) return [];
return Array.isArray(value) ? value : [value];
}

function getText(value: any): string {
if (typeof value === "string" || typeof value === "number") {
return String(value);
}

if (value && typeof value === "object") {
return String(value["#text"] ?? "");
}

return "";
}

function cleanText(value: any): string {
return getText(value)
.replace(/<!\[CDATA\[|\]\]>/g, "")
.replace(/<[^>]*>/g, " ")
.replace(/&nbsp;/g, " ")
.replace(/&amp;/g, "&")
.replace(/&quot;/g, '"')
.replace(/&#39;/g, "'")
.replace(/\s+/g, " ")
.trim()
.slice(0, 5000);
}

function getLink(item: any): string {
const link = item.link;

if (typeof link === "string") return link;

if (Array.isArray(link)) {
const selected =
link.find((x) => x["@_rel"] === "alternate") ?? link[0];

return selected?.["@_href"] ?? "";
}

return link?.["@_href"] ?? "";
}

function getImage(item: any): string | null {
const enclosure = asArray(item.enclosure)[0];
const media = asArray(item["media:content"])[0];
const thumbnail = asArray(item["media:thumbnail"])[0];

const image =
enclosure?.["@_url"] ??
media?.["@_url"] ??
thumbnail?.["@_url"] ??
null;

if (typeof image !== "string") return null;

try {
const url = new URL(image);
return url.protocol === "https:" ? image : null;
} catch {
return null;
}
}

function getPublishedDate(item: any): string | null {
const value =
getText(item.pubDate) ||
getText(item.published) ||
getText(item.updated);

if (!value) return null;

const date = new Date(value);

return Number.isNaN(date.getTime())
? null
: date.toISOString();
}

serve(async (req) => {
if (req.method === "OPTIONS") {
return new Response("ok", {
headers: corsHeaders,
});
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
},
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

const serviceKey = Deno.env.get(
"SUPABASE_SERVICE_ROLE_KEY",
);

if (!supabaseUrl || !serviceKey) {
throw new Error(
"Supabase URL or server service key is missing",
);
}

const supabase = createClient(
supabaseUrl,
serviceKey,
{
auth: {
persistSession: false,
autoRefreshToken: false,
},
},
);

const { data: sources, error: sourceError } =
await supabase
.from("discovery_sources")
.select("id,name,feed_url,category")
.eq("is_active", true)
.limit(20);

if (sourceError) {
throw new Error(
`Source database error: ${errorMessage(sourceError)}`,
);
}

let totalFound = 0;
let totalSaved = 0;

const results: any[] = [];

for (const source of sources ?? []) {
try {
const feedUrl = new URL(source.feed_url);

if (
feedUrl.protocol !== "https:" ||
!allowedHosts.includes(feedUrl.hostname)
) {
throw new Error("Feed URL host is not allowed");
}

const response = await fetch(feedUrl.toString(), {
headers: {
"User-Agent": "CINEMORA-Discovery/1.0",
"Accept":
"application/rss+xml, application/atom+xml, application/xml, text/xml",
},
signal: AbortSignal.timeout(15000),
});

if (!response.ok) {
throw new Error(
`Feed HTTP error: ${response.status}`,
);
}

const xml = await response.text();

if (xml.length > 2_000_000) {
throw new Error("Feed size exceeds 2 MB");
}

const parsed = parser.parse(xml);

const entries = asArray(
parsed.rss?.channel?.item ??
parsed.feed?.entry ??
parsed.channel?.item,
).slice(0, 20);

const rows = entries.flatMap((item) => {
const title = cleanText(item.title);
const link = getLink(item);

const guid =
cleanText(item.guid) ||
cleanText(item.id) ||
link;

if (!title || !link || !guid) {
return [];
}

try {
const itemUrl = new URL(link);

if (
itemUrl.protocol !== "https:" ||
!allowedHosts.includes(itemUrl.hostname)
) {
return [];
}
} catch {
return [];
}

return [{
source_id: source.id,
external_guid: guid.slice(0, 1000),
title,
content_url: link,
description: cleanText(
item.description ??
item.summary ??
item["content:encoded"],
),
image_url: getImage(item),
published_at: getPublishedDate(item),
category: source.category,
content_type: source.category,
status: "new",
}];
});

totalFound += rows.length;

if (rows.length > 0) {
const { data, error } = await supabase
.from("discovered_items")
.upsert(rows, {
onConflict: "source_id,external_guid",
ignoreDuplicates: true,
})
.select("id");

if (error) {
throw new Error(
`Saving items failed: ${errorMessage(error)}`,
);
}

totalSaved += data?.length ?? 0;
}

const { error: updateError } = await supabase
.from("discovery_sources")
.update({
last_checked_at: new Date().toISOString(),
last_error: null,
})
.eq("id", source.id);

if (updateError) {
throw new Error(
`Source update failed: ${errorMessage(updateError)}`,
);
}

results.push({
source: source.name,
found: rows.length,
status: "success",
});
} catch (error) {
const message = errorMessage(error);

await supabase
.from("discovery_sources")
.update({
last_checked_at: new Date().toISOString(),
last_error: message.slice(0, 500),
})
.eq("id", source.id);

results.push({
source: source.name,
status: "error",
error: message,
});
}
}

return new Response(
JSON.stringify({
success: true,
project: "CINEMORA",
service: "RSS Discovery",
feedsChecked: results.length,
itemsFound: totalFound,
newItemsSaved: totalSaved,
results,
}),
{
status: 200,
headers: {
...corsHeaders,
"Content-Type": "application/json",
},
},
);
} catch (error) {
return new Response(
JSON.stringify({
success: false,
error: errorMessage(error),
}),
{
status: 500,
headers: {
...corsHeaders,
"Content-Type": "application/json",
},
},
);
}
});
