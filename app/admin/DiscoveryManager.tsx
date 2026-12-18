"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "../lib/supabase/client";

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
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    {item.content_url && <a href={item.content_url} target="_blank" rel="noreferrer" className="text-sm font-semibold text-red-300 underline underline-offset-4">Open original article</a>}
                    <span className="text-xs text-gray-500">{new Date(item.discovered_at).toLocaleString()}</span>
                  </div>
                </div>
                {filter === "new" && (
                  <div className="flex shrink-0 items-start">
                    <button type="button" className={button} onClick={() => ignoreItem(item.id)} disabled={!!busy}>
                      {busy === item.id ? "Saving..." : "Ignore"}
                    </button>
                  </div>
                )}
              </div>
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
