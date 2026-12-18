"use client";

import { useEffect, useState } from "react";
import { createClient } from "../../lib/supabase/client";

type Content = { id: string; title: string; status: string };
type Source = {
  id: string; content_id: string; provider: string; source_label: string;
  source_page_url: string; embed_url: string; permission_confirmed: boolean;
  review_status: string; is_primary: boolean;
};

const inputClass = "w-full rounded-lg border border-white/10 bg-[#101522] p-3 text-white outline-none focus:border-red-500";
const providers = [
  { value: "youtube", label: "YouTube" },
  { value: "vimeo", label: "Vimeo" },
  { value: "internet_archive", label: "Internet Archive" },
  { value: "other_approved", label: "Direct MP4 (authorized host)" },
];

function allowedEmbed(provider: string, value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return false;
    if (provider === "youtube") return ["www.youtube.com", "youtube.com", "www.youtube-nocookie.com"].includes(url.hostname) && url.pathname.startsWith("/embed/");
    if (provider === "vimeo") return url.hostname === "player.vimeo.com" && url.pathname.startsWith("/video/");
    if (provider === "internet_archive") return url.hostname === "archive.org" && url.pathname.startsWith("/embed/");
    if (provider === "other_approved") return url.pathname.toLowerCase().endsWith(".mp4");
    return false;
  } catch { return false; }
}

export default function VideoSourcesPage() {
  const supabase = createClient();
  const [contents, setContents] = useState<Content[]>([]);
  const [sources, setSources] = useState<Source[]>([]);
  const [contentId, setContentId] = useState("");
  const [provider, setProvider] = useState("youtube");
  const [label, setLabel] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [embedUrl, setEmbedUrl] = useState("");
  const [permission, setPermission] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Loading admin access…");
  const [authorized, setAuthorized] = useState(false);

  async function load() {
    const [{ data: contentData }, { data: sourceData }] = await Promise.all([
      supabase.from("contents").select("id,title,status").order("title"),
      supabase.from("content_playback_sources").select("*").order("created_at", { ascending: false }),
    ]);
    setContents((contentData || []) as Content[]);
    setSources((sourceData || []) as Source[]);
  }

  useEffect(() => {
    let active = true;
    (async () => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) { if (active) setMessage("Please sign in with your CINEMORA admin account."); return; }
      const { data: isAdmin, error } = await supabase.rpc("is_cinemora_admin");
      if (!active) return;
      if (error || !isAdmin) { setMessage("Admin access required."); return; }
      setAuthorized(true);
      setMessage("");
      await load();
    })();
    return () => { active = false; };
  }, []);

  async function addSource(event: React.FormEvent) {
    event.preventDefault();
    if (!contentId || !label.trim() || !permission || !allowedEmbed(provider, embedUrl)) {
      setMessage("Choose a title, confirm permission, and enter a supported HTTPS embed URL or direct MP4 URL.");
      return;
    }
    try {
      const page = new URL(sourceUrl);
      if (page.protocol !== "https:") throw new Error();
    } catch { setMessage("Source page must be a valid HTTPS URL."); return; }

    setBusy(true); setMessage("");
    const { error } = await supabase.from("content_playback_sources").insert({
      content_id: contentId, provider, source_label: label.trim(),
      source_page_url: sourceUrl.trim(), embed_url: embedUrl.trim(),
      permission_confirmed: true, review_status: "pending",
    });
    setBusy(false);
    if (error) { setMessage(error.message); return; }
    setLabel(""); setSourceUrl(""); setEmbedUrl(""); setPermission(false);
    setMessage("Video source submitted for admin approval.");
    await load();
  }

  async function review(id: string, review_status: "approved" | "rejected") {
    const { error } = await supabase.from("content_playback_sources").update({ review_status, updated_at: new Date().toISOString() }).eq("id", id);
    setMessage(error ? error.message : `Source ${review_status}.`);
    if (!error) await load();
  }

  if (!authorized) return <main className="min-h-screen bg-[#080b14] p-8 text-white"><p>{message}</p><a className="mt-4 inline-block text-red-300 underline" href="/admin">Back to Admin</a></main>;

  return (
    <main className="min-h-screen bg-[#080b14] px-4 py-8 text-white sm:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <div><p className="text-sm font-bold tracking-widest text-red-400">CINEMORA CONTROL CENTER</p><h1 className="mt-2 text-3xl font-black">Video Sources</h1><a href="/player-demo" className="mt-3 inline-flex text-sm font-semibold text-red-300 underline">Try sample player demo</a></div>
          <a href="/admin" className="rounded-lg border border-white/15 px-4 py-2 hover:border-red-500">Back to Admin</a>
        </div>
        {message && <p className="mb-5 rounded-lg border border-white/10 bg-white/5 p-3 text-sm text-gray-200">{message}</p>}
        <form onSubmit={addSource} className="mb-8 space-y-4 rounded-2xl border border-white/10 bg-white/5 p-5">
          <h2 className="text-xl font-bold">Add external player</h2>
          <p className="text-sm text-gray-400">Only HTTPS sources are accepted. Direct MP4 must be hosted by a provider that permits public playback. Every source stays private until approved.</p>
          <label className="block text-sm text-gray-300">Movie / Series<select className={inputClass} value={contentId} onChange={e => setContentId(e.target.value)} required><option value="">Choose a title</option>{contents.map(c => <option key={c.id} value={c.id}>{c.title} ({c.status})</option>)}</select></label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm text-gray-300">Provider<select className={inputClass} value={provider} onChange={e => setProvider(e.target.value)}>{providers.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}</select></label>
            <label className="block text-sm text-gray-300">Source label<input className={inputClass} value={label} onChange={e => setLabel(e.target.value)} placeholder="Official video / Public-domain film" required /></label>
          </div>
          <label className="block text-sm text-gray-300">Original source page URL<input className={inputClass} type="url" value={sourceUrl} onChange={e => setSourceUrl(e.target.value)} placeholder="https://…" required /></label>
          <label className="block text-sm text-gray-300">{provider === "other_approved" ? "Direct MP4 file URL" : "Official embed URL"}<input className={inputClass} type="url" value={embedUrl} onChange={e => setEmbedUrl(e.target.value)} placeholder={provider === "other_approved" ? "https://authorized-host.example/video.mp4" : "https://www.youtube-nocookie.com/embed/VIDEO_ID"} required /></label>
          <label className="flex items-start gap-3 text-sm text-gray-300"><input className="mt-1" type="checkbox" checked={permission} onChange={e => setPermission(e.target.checked)} />I confirm this video is authorized for embedding and public playback on CINEMORA.</label>
          <button disabled={busy} className="rounded-lg bg-red-600 px-5 py-3 font-bold hover:bg-red-700 disabled:opacity-50">{busy ? "Submitting…" : "Submit for approval"}</button>
        </form>
        <section className="space-y-3">
          <h2 className="text-xl font-bold">Submitted sources</h2>
          {sources.length === 0 ? <p className="rounded-xl border border-white/10 p-5 text-gray-400">No external video sources added yet.</p> : sources.map(s => (
            <article key={s.id} className="flex flex-col gap-3 rounded-xl border border-white/10 bg-white/5 p-4 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1"><p className="font-semibold">{contents.find(c => c.id === s.content_id)?.title || "Unknown title"} · {s.source_label}</p><p className="mt-1 break-all text-xs text-gray-400">{s.provider} · {s.review_status} · {s.embed_url}</p></div>
              {s.review_status === "pending" && <div className="flex gap-2"><button onClick={() => review(s.id, "approved")} className="rounded-lg bg-green-700 px-3 py-2 text-sm font-semibold">Approve</button><button onClick={() => review(s.id, "rejected")} className="rounded-lg bg-red-800 px-3 py-2 text-sm font-semibold">Reject</button></div>}
            </article>
          ))}
        </section>
      </div>
    </main>
  );
}
