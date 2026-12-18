"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "../lib/supabase/client";

type ContentOption = { id: string; title: string };
type CommonsResult = {
  title: string;
  imageUrl: string;
  originalUrl: string;
  sourcePageUrl: string;
  creator: string;
  credit: string;
  license: string;
  licenseUrl: string;
  attributionText: string;
  attributionRequired: boolean;
  usageTerms: string;
  copyrightStatus: string;
  width: number | null;
  height: number | null;
  mime: string | null;
  hasLicenseMetadata: boolean;
};
type Asset = {
  id: string;
  content_id: string;
  asset_type: "poster" | "backdrop" | "still" | "logo";
  asset_url: string;
  source_provider: string | null;
  source_page_url: string | null;
  creator_name: string | null;
  license_code: string | null;
  license_url: string | null;
  attribution_text: string | null;
  review_status: "pending" | "approved" | "rejected";
  is_primary: boolean;
  contents?: { title: string } | null;
};

const emptyForm = {
  content_id: "",
  asset_type: "poster" as Asset["asset_type"],
  asset_url: "",
  source_provider: "",
  source_page_url: "",
  creator_name: "",
  license_code: "",
  license_url: "",
  attribution_text: "",
  is_primary: true,
};

function validHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export default function ArtworkManager() {
  const supabase = useMemo(() => createClient(), []);
  const [contents, setContents] = useState<ContentOption[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [message, setMessage] = useState("");
  const [commonsQuery, setCommonsQuery] = useState("");
  const [commonsResults, setCommonsResults] = useState<CommonsResult[]>([]);
  const [commonsLoading, setCommonsLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [contentResult, assetResult] = await Promise.all([
      supabase.from("contents").select("id,title").order("title"),
      supabase.from("content_assets").select("*, contents(title)").order("created_at", { ascending: false }),
    ]);
    if (contentResult.error) setMessage(contentResult.error.message);
    else setContents(contentResult.data || []);
    if (assetResult.error) {
      setMessage(assetResult.error.message);
      setAssets([]);
    } else {
      setAssets((assetResult.data || []) as Asset[]);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    void load();
  }, [load]);

  async function searchCommons(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (commonsQuery.trim().length < 2) {
      setMessage("Enter at least 2 characters to search Wikimedia Commons.");
      return;
    }
    setCommonsLoading(true);
    setMessage("");
    setCommonsResults([]);
    try {
      const response = await fetch(`/api/commons-artwork?q=${encodeURIComponent(commonsQuery.trim())}`);
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.error || "Commons search failed.");
      setCommonsResults((payload.results || []) as CommonsResult[]);
      if (!payload.results?.length) setMessage("No Commons images found. Try a shorter title or a different search phrase.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Commons search failed.");
    } finally {
      setCommonsLoading(false);
    }
  }

  function useCommonsResult(result: CommonsResult) {
    setForm((current) => ({
      ...current,
      asset_url: result.imageUrl,
      source_provider: "Wikimedia Commons",
      source_page_url: result.sourcePageUrl,
      creator_name: result.creator,
      license_code: result.license,
      license_url: result.licenseUrl,
      attribution_text: result.attributionText,
    }));
    setMessage(
      result.hasLicenseMetadata
        ? "Commons details copied into the review form. Verify the file page and license terms before adding it."
        : "This file has incomplete machine-readable license details. Do not approve it until its Commons page is manually verified."
    );
    setCommonsResults([]);
  }

  function updateField<K extends keyof typeof emptyForm>(field: K, value: (typeof emptyForm)[K]) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function editAsset(asset: Asset) {
    setEditingId(asset.id);
    setForm({
      content_id: asset.content_id,
      asset_type: asset.asset_type,
      asset_url: asset.asset_url,
      source_provider: asset.source_provider || "",
      source_page_url: asset.source_page_url || "",
      creator_name: asset.creator_name || "",
      license_code: asset.license_code || "",
      license_url: asset.license_url || "",
      attribution_text: asset.attribution_text || "",
      is_primary: asset.is_primary,
    });
    setMessage("");
  }

  async function saveAsset(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.content_id) {
      setMessage("Choose a catalog title first.");
      return;
    }
    if (!validHttpUrl(form.asset_url)) {
      setMessage("Artwork URL must be a valid HTTP or HTTPS link.");
      return;
    }
    for (const [label, value] of [["Source page", form.source_page_url], ["License", form.license_url]] as const) {
      if (value && !validHttpUrl(value)) {
        setMessage(`${label} URL must be a valid HTTP or HTTPS link.`);
        return;
      }
    }

    setSaving(true);
    setMessage("");
    const payload = {
      ...form,
      source_provider: form.source_provider.trim() || null,
      source_page_url: form.source_page_url.trim() || null,
      creator_name: form.creator_name.trim() || null,
      license_code: form.license_code.trim() || null,
      license_url: form.license_url.trim() || null,
      attribution_text: form.attribution_text.trim() || null,
      updated_at: new Date().toISOString(),
    };
    let saveError: string | null = null;
    let reviewReset = false;
    if (editingId) {
      const { data: previous, error: previousError } = await supabase
        .from("content_assets")
        .select("asset_type, asset_url, source_provider, source_page_url, creator_name, license_code, license_url, attribution_text")
        .eq("id", editingId)
        .single();
      if (previousError || !previous) {
        setMessage(previousError?.message || "Could not verify the existing artwork record.");
        setSaving(false);
        return;
      }
      reviewReset = (
        ["asset_type", "asset_url", "source_provider", "source_page_url", "creator_name", "license_code", "license_url", "attribution_text"] as const
      ).some((key) => (previous[key] || "") !== (payload[key] || ""));
      const { error } = await supabase
        .from("content_assets")
        .update({
          ...payload,
          ...(reviewReset ? { review_status: "pending" } : {}),
        })
        .eq("id", editingId);
      saveError = error?.message || null;
    } else {
      const { error } = await supabase.from("content_assets").insert({ ...payload, review_status: "pending" });
      saveError = error?.message || null;
    }

    if (saveError) {
      setMessage(saveError);
    } else {
      setMessage(
        reviewReset
          ? "Artwork rights or source details changed. The asset has been returned to pending review."
          : editingId
            ? "Artwork details updated."
            : "Artwork added to the review queue."
      );
      setForm(emptyForm);
      setEditingId("");
      await load();
    }
    setSaving(false);
  }

  async function queueExistingAssets() {
    setSaving(true);
    setMessage("");
    const { data: catalog, error: catalogError } = await supabase
      .from("contents")
      .select("id, poster_url, backdrop_url");
    if (catalogError) {
      setMessage(catalogError.message);
      setSaving(false);
      return;
    }
    const { data: existing, error: existingError } = await supabase
      .from("content_assets")
      .select("content_id, asset_type, asset_url");
    if (existingError) {
      setMessage(existingError.message);
      setSaving(false);
      return;
    }
    const known = new Set((existing || []).map((item) => `${item.content_id}:${item.asset_type}:${item.asset_url}`));
    const rows = (catalog || []).flatMap((item) => [
      item.poster_url ? { content_id: item.id, asset_type: "poster", asset_url: item.poster_url } : null,
      item.backdrop_url ? { content_id: item.id, asset_type: "backdrop", asset_url: item.backdrop_url } : null,
    ]).filter((item): item is { content_id: string; asset_type: string; asset_url: string } => !!item)
      .filter((item) => !known.has(`${item.content_id}:${item.asset_type}:${item.asset_url}`))
      .map((item) => ({ ...item, source_provider: "Legacy catalog field", review_status: "pending", is_primary: true }));
    if (!rows.length) {
      setMessage("No unreviewed legacy poster or backdrop URLs found.");
      setSaving(false);
      return;
    }
    const { error } = await supabase.from("content_assets").insert(rows);
    setMessage(error ? error.message : `${rows.length} artwork item(s) added to the license review queue.`);
    if (!error) await load();
    setSaving(false);
  }

  async function setReviewStatus(asset: Asset, status: "approved" | "rejected") {
    if (status === "approved") {
      if (!asset.source_page_url || !asset.creator_name || !asset.license_code || !asset.license_url || !asset.attribution_text) {
        setMessage("Cannot approve: source page, creator, license code, license URL, and attribution are all required.");
        return;
      }
      if (!validHttpUrl(asset.source_page_url) || !validHttpUrl(asset.license_url)) {
        setMessage("Cannot approve: source and license links must be valid HTTP or HTTPS URLs.");
        return;
      }
    }
    setBusyId(asset.id);
    const { error } = await supabase.from("content_assets")
      .update({ review_status: status, updated_at: new Date().toISOString() })
      .eq("id", asset.id);
    if (error) setMessage(error.message);
    else {
      setMessage(status === "approved" ? "Artwork approved and now eligible for the public catalog." : "Artwork rejected.");
      await load();
    }
    setBusyId("");
  }

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-white/10 bg-white/5 p-4">
        <h3 className="text-lg font-bold">Artwork license review</h3>
        <p className="mt-1 text-sm text-gray-400">
          Every poster, backdrop, still or logo must have its own source, creator, license and attribution. Only approved assets for published titles are visible publicly.
        </p>
        <button type="button" onClick={queueExistingAssets} disabled={saving} className="mt-3 rounded-lg border border-white/20 px-4 py-2 text-sm font-semibold disabled:opacity-50">
          {saving ? "Checking..." : "Queue existing poster/backdrop URLs for review"}
        </button>
      </section>

      <section className="space-y-4 rounded-xl border border-white/10 bg-white/5 p-4">
        <div>
          <h4 className="font-bold">Find artwork on Wikimedia Commons</h4>
          <p className="mt-1 text-sm text-gray-400">
            Search reusable media and retrieve each file's published creator and license details. Search results are suggestions only; they are never approved automatically.
          </p>
        </div>
        <form onSubmit={searchCommons} className="flex flex-col gap-2 sm:flex-row">
          <input
            value={commonsQuery}
            onChange={(event) => setCommonsQuery(event.target.value)}
            placeholder="Search title, actor, character, or artwork..."
            aria-label="Search Wikimedia Commons artwork"
            className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/30 p-3"
          />
          <button type="submit" disabled={commonsLoading || commonsQuery.trim().length < 2} className="rounded-lg bg-red-600 px-5 py-3 font-semibold disabled:opacity-50">
            {commonsLoading ? "Searching..." : "Search Commons"}
          </button>
        </form>
        {commonsResults.length > 0 && (
          <div className="grid gap-3 sm:grid-cols-2">
            {commonsResults.map((result) => (
              <article key={result.sourcePageUrl} className="overflow-hidden rounded-lg border border-white/10 bg-black/20">
                <div className="flex gap-3 p-3">
                  <img src={result.imageUrl} alt="" loading="lazy" className="h-28 w-24 shrink-0 rounded bg-black/30 object-contain" />
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-semibold">{result.title}</p>
                    <p className="mt-1 text-xs text-gray-400">{result.creator || "Creator not identified"}</p>
                    <p className="mt-1 text-xs text-gray-300">{result.license || "License metadata missing"}</p>
                    {result.attributionRequired && <p className="mt-1 text-xs text-amber-300">Attribution required</p>}
                    {result.usageTerms && <p className="mt-1 text-xs text-gray-400">Terms: {result.usageTerms}</p>}
                    <p className="mt-1 text-xs text-gray-500">{result.width && result.height ? `${result.width} × ${result.height}` : ""} {result.mime || ""}</p>
                    {!result.hasLicenseMetadata && <p className="mt-1 text-xs text-amber-300">Manual license check required</p>}
                    {result.copyrightStatus && result.copyrightStatus.toLowerCase() !== "false" && <p className="mt-1 text-xs text-amber-300">Copyright status: {result.copyrightStatus}</p>}
                    <a href={result.sourcePageUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-xs text-red-300 underline">Open Commons file page</a>
                  </div>
                </div>
                <button type="button" onClick={() => useCommonsResult(result)} disabled={!form.content_id} className="w-full border-t border-white/10 px-3 py-2 text-sm font-semibold text-white hover:bg-white/10 disabled:opacity-40">
                  {form.content_id ? "Use details in review form" : "Choose a catalog title first"}
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      <form onSubmit={saveAsset} className="space-y-4 rounded-xl border border-white/10 bg-white/5 p-4">
        <div className="flex items-center justify-between gap-3">
          <h4 className="font-bold">{editingId ? "Edit artwork record" : "Add artwork for review"}</h4>
          {editingId && <button type="button" onClick={() => { setEditingId(""); setForm(emptyForm); }} className="text-sm text-red-300 underline">Cancel edit</button>}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm text-gray-300">Catalog title
            <select required value={form.content_id} onChange={(e) => updateField("content_id", e.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-[#101522] p-3">
              <option value="">Select title</option>
              {contents.map((content) => <option key={content.id} value={content.id}>{content.title}</option>)}
            </select>
          </label>
          <label className="text-sm text-gray-300">Asset type
            <select value={form.asset_type} onChange={(e) => updateField("asset_type", e.target.value as Asset["asset_type"])} className="mt-1 w-full rounded-lg border border-white/10 bg-[#101522] p-3">
              <option value="poster">Poster</option><option value="backdrop">Backdrop</option><option value="still">Still</option><option value="logo">Logo</option>
            </select>
          </label>
        </div>
        <label className="block text-sm text-gray-300">Artwork URL
          <input required type="url" value={form.asset_url} onChange={(e) => updateField("asset_url", e.target.value)} placeholder="https://..." className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 p-3" />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm text-gray-300">Provider / source
            <input value={form.source_provider} onChange={(e) => updateField("source_provider", e.target.value)} placeholder="Wikimedia Commons" className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 p-3" />
          </label>
          <label className="text-sm text-gray-300">Creator / author
            <input value={form.creator_name} onChange={(e) => updateField("creator_name", e.target.value)} placeholder="Photographer or creator" className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 p-3" />
          </label>
          <label className="text-sm text-gray-300">Source file page URL
            <input type="url" value={form.source_page_url} onChange={(e) => updateField("source_page_url", e.target.value)} placeholder="https://commons.wikimedia.org/wiki/File:..." className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 p-3" />
          </label>
          <label className="text-sm text-gray-300">License code
            <input value={form.license_code} onChange={(e) => updateField("license_code", e.target.value)} placeholder="CC BY-SA 4.0, CC0, Public domain" className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 p-3" />
          </label>
          <label className="text-sm text-gray-300">License URL
            <input type="url" value={form.license_url} onChange={(e) => updateField("license_url", e.target.value)} placeholder="https://creativecommons.org/licenses/..." className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 p-3" />
          </label>
          <label className="text-sm text-gray-300">Attribution text
            <input value={form.attribution_text} onChange={(e) => updateField("attribution_text", e.target.value)} placeholder="Creator, source and license credit" className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 p-3" />
          </label>
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-300">
          <input type="checkbox" checked={form.is_primary} onChange={(e) => updateField("is_primary", e.target.checked)} />
          Primary asset for this type
        </label>
        <button type="submit" disabled={saving} className="w-full rounded-lg bg-red-600 py-3 font-bold disabled:opacity-50">
          {saving ? "Saving..." : editingId ? "Update artwork record" : "Add to review queue"}
        </button>
      </form>

      {message && <p role="status" className="rounded-lg border border-white/10 bg-white/10 p-3 text-sm text-gray-200">{message}</p>}

      {loading ? <p className="py-8 text-center text-gray-400">Loading artwork records...</p> : assets.length === 0 ? (
        <p className="py-8 text-center text-gray-400">No artwork records yet.</p>
      ) : (
        <div className="space-y-3">
          {assets.map((asset) => (
            <article key={asset.id} className="rounded-xl border border-white/10 bg-white/5 p-4">
              <div className="flex flex-col gap-3 sm:flex-row">
                <img src={asset.asset_url} alt="" loading="lazy" className="h-32 w-24 rounded-lg bg-black/30 object-cover" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-gray-400">
                    <span className="rounded-full bg-white/10 px-2 py-1">{asset.asset_type}</span>
                    <span>{asset.review_status}</span>
                    {asset.is_primary && <span>Primary</span>}
                  </div>
                  <h5 className="mt-2 font-bold">{asset.contents?.title || "Unknown title"}</h5>
                  <p className="mt-1 break-all text-xs text-gray-500">{asset.asset_url}</p>
                  <p className="mt-2 text-sm text-gray-300">{asset.attribution_text || "Attribution not yet recorded"}</p>
                  <p className="mt-1 text-xs text-gray-500">{asset.license_code || "License not yet recorded"}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => editAsset(asset)} className="rounded-lg border border-white/20 px-3 py-2 text-sm">Edit details</button>
                {asset.review_status !== "approved" && <button type="button" disabled={!!busyId} onClick={() => setReviewStatus(asset, "approved")} className="rounded-lg bg-green-700 px-3 py-2 text-sm font-semibold disabled:opacity-50">{busyId === asset.id ? "Saving..." : "Approve"}</button>}
                {asset.review_status !== "rejected" && <button type="button" disabled={!!busyId} onClick={() => setReviewStatus(asset, "rejected")} className="rounded-lg bg-red-800 px-3 py-2 text-sm font-semibold disabled:opacity-50">Reject</button>}
                {asset.source_page_url && <a href={asset.source_page_url} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-white/20 px-3 py-2 text-sm">Source page</a>}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
