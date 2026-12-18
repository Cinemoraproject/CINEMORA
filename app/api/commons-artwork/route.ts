import { NextRequest, NextResponse } from "next/server";
import { createClient } from "../../lib/supabase/server";

export const dynamic = "force-dynamic";

const COMMONS_API = "https://commons.wikimedia.org/w/api.php";
const USER_AGENT = "CINEMORA/1.0 (https://cinemora-omega.vercel.app/)";

async function requireAdmin() {
  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return false;
  const { data: isAdmin, error: adminError } = await supabase.rpc("is_cinemora_admin");
  return !adminError && isAdmin === true;
}

function plainText(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/<br\s*\/?\s*>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function metadataValue(metadata: Record<string, { value?: unknown }> | undefined, key: string) {
  return plainText(metadata?.[key]?.value);
}

export async function GET(request: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ success: false, error: "Admin permission required." }, { status: 403 });
  }

  const query = request.nextUrl.searchParams.get("q")?.trim() || "";
  if (query.length < 2 || query.length > 100) {
    return NextResponse.json({ success: false, error: "Enter an artwork search between 2 and 100 characters." }, { status: 400 });
  }

  try {
    const url = new URL(COMMONS_API);
    const params: Record<string, string> = {
      action: "query",
      generator: "search",
      gsrsearch: query,
      gsrnamespace: "6",
      gsrlimit: "10",
      prop: "imageinfo",
      iiprop: "url|extmetadata",
      iiurlwidth: "640",
      format: "json",
      formatversion: "2",
    };
    Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));

    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": USER_AGENT,
        "Api-User-Agent": USER_AGENT,
      },
      next: { revalidate: 900 },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error(`Wikimedia Commons returned HTTP ${response.status}`);

    const payload = await response.json();
    const pages = Array.isArray(payload?.query?.pages) ? payload.query.pages : [];
    const results = pages.flatMap((page: any) => {
      const info = page?.imageinfo?.[0];
      if (!info?.url || !info?.descriptionurl) return [];
      const metadata = info.extmetadata as Record<string, { value?: unknown }> | undefined;
      const license = metadataValue(metadata, "LicenseShortName");
      const licenseUrl = metadataValue(metadata, "LicenseUrl");
      const artist = metadataValue(metadata, "Artist");
      const credit = metadataValue(metadata, "Credit");
      const attribution = metadataValue(metadata, "Attribution");
      const attributionRequired = metadataValue(metadata, "AttributionRequired").toLowerCase();
      const usageTerms = metadataValue(metadata, "UsageTerms");
      const copyrightStatus = metadataValue(metadata, "Copyrighted");
      const creator = artist || credit;
      const attributionText = attribution || [creator, "Wikimedia Commons", license].filter(Boolean).join(" / ");

      return [{
        title: typeof page.title === "string" ? page.title.replace(/^File:/, "") : "Untitled file",
        imageUrl: info.thumburl || info.url,
        originalUrl: info.url,
        sourcePageUrl: info.descriptionurl,
        creator,
        credit,
        license,
        licenseUrl,
        attributionText,
        attributionRequired: attributionRequired === "true" || attributionRequired === "yes",
        usageTerms,
        copyrightStatus,
        width: info.width || null,
        height: info.height || null,
        mime: info.mime || null,
        hasLicenseMetadata: Boolean(license && licenseUrl),
      }];
    });

    return NextResponse.json(
      { success: true, provider: "Wikimedia Commons", results },
      { headers: { "Cache-Control": "private, max-age=300" } },
    );
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : "Wikimedia Commons lookup failed.",
    }, { status: 502 });
  }
}
