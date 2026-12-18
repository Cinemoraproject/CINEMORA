
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
"Access-Control-Allow-Origin": "*",
"Access-Control-Allow-Headers":
"authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
if (req.method === "OPTIONS") {
return new Response("ok", { headers: corsHeaders });
}

try {
return new Response(
JSON.stringify({
success: true,
project: "CINEMORA",
service: "Automatic Discovery",
status: "ready",
message: "Discovery engine is ready for API integration.",
supportedCategories: [
"Movies",
"Series",
"Anime",
"Drama",
"TV Shows",
"Documentary"
]
}),
{
headers: {
...corsHeaders,
"Content-Type": "application/json",
},
status: 200,
}
);
} catch {
return new Response(
JSON.stringify({ success: false, error: "Internal server error" }),
{
headers: {
...corsHeaders,
"Content-Type": "application/json",
},
status: 500,
}
);
}
});
