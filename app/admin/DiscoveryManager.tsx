"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "../lib/supabase/client";

type ProviderCandidate = { provider_id: string; title: string; description?: string; format?: string; type?: string; genres?: string[]; source_url?: string; };

type SavedProviderMetadata = {
  provider: "anilist" | "tvmaze";
  title?: string;
  description?: string;
  license?: string;
  attribution?: string;
  license_review?: string;
  source_url?: string;
  review_status?: string;
  requires_human_verification?: boolean;
};

function getSavedProviderMetadata(value: Record<string, unknown> | null): SavedProviderMetadata[] {
  if (!value) return [];
  return (["anilist", "tvmaze"] as const).flatMap((provider) => {
    const record = value[provider];
    if (!record || typeof record !== "object" || Array.isArray(record)) return [];
    return [{ provider, ...(record as Omit<SavedProviderMetadata, "provider">) }];
  });
}

type DiscoveryItem = {
  id: string;
  title: string;
  description: string | null;
  content_url: string | null;
  image_url: string | null;
  category: string | null;
  classification: string | null;
  confidence_score: number | null;
  filter_reason: string | null;
  metadata_json: Record<string, unknown> | null;
  published_at: string | null;
  discovered_at: string;
  source: { name: string; feed_url: string } | null;
};

const panel = "rounded-xl border border-white/10 bg-white/5 p-4";
const button = "rounded-lg border border-white/15 px-4 py-2 text-sm font-semibold transition hover:border-red-500 disabled:cursor-not-allowed disabled:opacity-50";

export default function DiscoveryManager() {
  const supabase = useMemo(() => createClient(), []);
  const [items, setItems] = useState<DiscoveryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [filter, setFilter] = useState<"new" | "ignored">("new");
  const [metadataTargetId, setMetadataTargetId] = useState("");
  const [metadataProvider, setMetadataProvider] = useState<"anilist" | "tvmaze">("anilist");
  const [metadataQuery, setMetadataQuery] = useState("");
  const [metadataCandidates, setMetadataCandidates] = useState<ProviderCandidate[]>([]);

  const loadItems = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.functions.invoke("content-pipeline", {
      body: { action: "list", status: filter, limit: 50 },
    });
    if (error) {
      setMessage(error.message || "Could not load discovery items.");
      setItems([]);
    } else if (!data?.success) {
      setMessage(data?.error || "Could not load discovery items.");
      setItems([]);
    } else {
      setItems((data.items || []) as DiscoveryItem[]);
      setMessage("");
    }
    setLoading(false);
  }, [filter, supabase]);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  async function runPipeline() {
    setBusy("scan");
    setMessage("Checking free RSS sources...");
    const scan = await supabase.functions.invoke("discover-content", { body: {} });
    if (scan.error || !scan.data?.success) {
      setMessage(scan.data?.error || scan.error?.message || "RSS scan failed.");
      setBusy("");
      return;
    }

    setMessage("RSS scan complete. Classifying new articles...");
    const classify = await supabase.functions.invoke("smart-classifier", {
      body: { limit: 100 },
    });
    if (classify.error || !classify.data?.success) {
      setMessage(classify.data?.error || classify.error?.message || "Classification failed.");
    } else {
      setMessage(`Scan complete: ${scan.data.newItemsSaved ?? 0} new items saved; ${classify.data.processed ?? 0} classified.`);
    }
    await loadItems();
    setBusy("");
  }

  async function searchProviderMetadata(item: DiscoveryItem) {
    if (metadataQuery.trim().length < 2) {
      setMessage("Enter at least two characters to search metadata.");
      return;
    }
    setMetadataTargetId(item.id);
    setBusy("metadata-search");
    setMessage("Searching provider metadata...");
    setMetadataCandidates([]);
    const { data, error } = await supabase.functions.invoke("catalog-metadata-enrichment", {
      body: { provider: metadataProvider, action: "search", title: metadataQuery.trim() },
    });
    if (error || !data?.success) {
      setMessage(data?.error || error?.message || "Metadata search failed.");
    } else {
      setMetadataCandidates((data.candidates || []) as ProviderCandidate[]);
      setMessage(data.candidates?.length ? "Choose the exact matching title. Nothing is selected automatically." : "No matches found.");
    }
    setBusy("");
  }

  async function attachProviderMetadata(item: DiscoveryItem, candidate: ProviderCandidate) {
    setBusy("metadata-attach");
    setMessage("Verifying and saving the selected provider record...");
    const { data, error } = await supabase.functions.invoke("catalog-metadata-enrichment", {
      body: {
        provider: metadataProvider,
        action: "attach",
        provider_id: candidate.provider_id,
        discovery_item_id: item.id,
      },
    });
    if (error || !data?.success) {
      setMessage(data?.error || error?.message || "Could not attach metadata.");
    } else {
      setMetadataTargetId("");
      setMetadataCandidates([]);
      await loadItems();
      setMessage("Metadata saved for admin review. No artwork or content was published.");
    }
    setBusy("");
  }

  async function ignoreItem(id: string) {
    setBusy(id);
    const { data, error } = await supabase.functions.invoke("content-pipeline", {
      body: { action: "ignore", id },
    });
    if (error || !data?.success) {
      setMessage(data?.error || error?.message || "Could not update this item.");
    } else {
      setMessage("Item moved to ignored.");
      await loadItems();
    }
    setBusy("");
  }

  return (
    <div className="space-y-5">
      <div className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold">Automatic Discovery</h3>
            <p className="mt-1 text-sm text-gray-400">
              Free RSS discovery from approved sources. Articles are not automatically treated as verified titles.
            </p>
          </div>
          <button type="button" className={button + " bg-red-600 border-red-600"} onClick={runPipeline} disabled={!!busy}>
            {busy === "scan" ? "Working..." : "Run discovery"}
          </button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className={button} onClick={loadItems} disabled={loading || !!busy}>Refresh</button>
          <button type="button" className={button + (filter === "new" ? " border-red-500 bg-red-600/20" : "")} onClick={() => setFilter("new")}>New items</button>
          <button type="button" className={button + (filter === "ignored" ? " border-red-500 bg-red-600/20" : "")} onClick={() => setFilter("ignored")}>Ignored</button>
        </div>
      </div>

      {message && <p role="status" className="rounded-lg border border-white/10 bg-white/10 p-3 text-sm text-gray-200">{message}</p>}

      {loading ? (
        <p className="py-10 text-center text-gray-400">Loading discovery items...</p>
      ) : items.length === 0 ? (
        <div className={panel + " py-10 text-center text-gray-400"}>No {filter} discovery items.</div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <article key={item.id} className={panel}>
              <div className="flex flex-col gap-4 sm:flex-row">
                {item.image_url && (
                  <img src={item.image_url} alt="" loading="lazy" className="h-28 w-20 rounded-lg bg-black/30 object-cover" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-gray-400">
                    <span className="rounded-full bg-white/10 px-2 py-1">{item.classification || "unclassified"}</span>
                    <span>{item.category || "Uncategorized"}</span>
                    <span>Confidence: {item.confidence_score ?? 0}%</span>
                    <span>{item.source?.name || "Unknown source"}</span>
                  </div>
                  <h4 className="mt-2 text-base font-bold">{item.title}</h4>
                  {item.description && <p className="mt-2 line-clamp-3 text-sm leading-6 text-gray-300">{item.description}</p>}
                  {item.filter_reason && <p className="mt-2 text-xs text-amber-300">{item.filter_reason}</p>}
                  {getSavedProviderMetadata(item.metadata_json).map((record) => (
                    <div key={record.provider} className="mt-3 rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold uppercase text-emerald-300">{record.provider} metadata attached</span>
                        <span className="text-xs text-gray-400">Review: {record.review_status || "pending"}</span>
                      </div>
                      <p className="mt-1 text-sm font-semibold">{record.title || "Provider record"}</p>
                      {record.description && <p className="mt-1 line-clamp-3 text-xs text-gray-300">{record.description}</p>}
                      <p className="mt-2 text-xs text-gray-400">License: {record.license || "Not specified"} · {record.attribution || "Attribution pending"}</p>
                      {record.license_review && <p className="mt-1 text-xs text-amber-300">{record.license_review}</p>}
                      {record.source_url && <a href={record.source_url} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs text-red-300 underline">Open provider source</a>}
                      {record.requires_human_verification && <p className="mt-1 text-xs text-amber-300">Human verification required before catalog use.</p>}
                    </div>
                  ))}
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    {item.content_url && <a href={item.content_url} target="_blank" rel="noreferrer" className="text-sm font-semibold text-red-300 underline underline-offset-4">Open original article</a>}
                    <span className="text-xs text-gray-500">{new Date(item.discovered_at).toLocaleString()}</span>
                  </div>
                </div>
                {filter === "new" && (
                  <div className="flex shrink-0 flex-wrap items-start gap-2">
                    <button type="button" className={button} onClick={() => {
                      setMetadataTargetId(metadataTargetId === item.id ? "" : item.id);
                      setMetadataQuery(item.title);
                      setMetadataCandidates([]);
                      setMessage("");
                    }} disabled={!!busy}>
                      {metadataTargetId === item.id ? "Close metadata" : "Find metadata"}
                    </button>
                    <button type="button" className={button} onClick={() => ignoreItem(item.id)} disabled={!!busy}>
                      {busy === item.id ? "Saving..." : "Ignore"}
                    </button>
                  </div>
                )}
              </div>
              {filter === "new" && metadataTargetId === item.id && (
                <div className="mt-4 rounded-xl border border-red-500/20 bg-black/20 p-4">
                  <h5 className="font-semibold text-red-300">Verified metadata lookup</h5>
                  <p className="mt-1 text-xs text-gray-400">Search a provider, then manually choose the correct match. Metadata stays pending review; artwork is not imported.</p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-[150px_1fr_auto]">
                    <select value={metadataProvider} onChange={(event) => { setMetadataProvider(event.target.value as "anilist" | "tvmaze"); setMetadataCandidates([]); }} className="rounded-lg border border-white/10 bg-[#101522] p-3 text-sm">
                      <option value="anilist">AniList · Anime</option>
                      <option value="tvmaze">TVmaze · TV / Series</option>
                    </select>
                    <input value={metadataQuery} onChange={(event) => setMetadataQuery(event.target.value)} maxLength={180} placeholder="Search title..." className="min-w-0 rounded-lg border border-white/10 bg-black/30 p-3 text-sm" />
                    <button type="button" className={button + " bg-red-600"} disabled={!!busy || metadataQuery.trim().length < 2} onClick={() => searchProviderMetadata(item)}>
                      {busy === "metadata-search" ? "Searching..." : "Search"}
                    </button>
                  </div>
                  {metadataCandidates.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {metadataCandidates.map((candidate) => (
                        <div key={candidate.provider_id} className="flex flex-col gap-2 rounded-lg border border-white/10 p-3 sm:flex-row sm:items-center">
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold">{candidate.title} <span className="text-xs text-gray-500">#{candidate.provider_id}</span></p>
                            <p className="mt-1 text-xs text-gray-400">{candidate.description || candidate.format || candidate.type || "Provider record"}{candidate.genres?.length ? " · " + candidate.genres.slice(0, 4).join(", ") : ""}</p>
                            {candidate.source_url && <a href={candidate.source_url} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs text-red-300 underline">Open source record</a>}
                          </div>
                          <button type="button" className={button} disabled={!!busy} onClick={() => attachProviderMetadata(item, candidate)}>
                            {busy === "metadata-attach" ? "Saving..." : "Use this match"}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="mt-3 text-xs text-gray-500">TVmaze data is CC BY-SA and may require ShareAlike compatibility. AniList reuse terms must be reviewed. Neither provider supplies approved artwork through this tool.</p>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
      <p className="text-xs leading-5 text-gray-500">
        Safety rule: RSS articles remain news. Add a title to the public catalog only after checking a reliable metadata record and image license.
      </p>
    </div>
  );
}
