"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { createClient } from "../../lib/supabase/client";

type Source = { id: string; provider: string; source_label: string; embed_url: string; is_primary: boolean };
type Title = { id: string; title: string; status: string };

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

export default function WatchPage() {
  const params = useParams<{ id: string }>();
  const [title, setTitle] = useState<Title | null>(null);
  const [sources, setSources] = useState<Source[]>([]);
  const [active, setActive] = useState<Source | null>(null);
  const [message, setMessage] = useState("Loading player…");
  const [playbackError, setPlaybackError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = createClient();
      const { data: content } = await supabase.from("contents").select("id,title,status").eq("id", params.id).eq("status", "published").maybeSingle();
      if (!content) { if (!cancelled) setMessage("This title is not available."); return; }
      const { data } = await supabase.from("content_playback_sources").select("id,provider,source_label,embed_url,is_primary").eq("content_id", params.id).eq("review_status", "approved").eq("permission_confirmed", true).order("is_primary", { ascending: false });
      if (cancelled) return;
      setTitle(content as Title);
      const safe = ((data || []) as Source[]).filter(s => allowedEmbed(s.provider, s.embed_url));
      setSources(safe);
      setActive(safe[0] || null);
      setMessage(safe.length ? "" : "No approved external player is available for this title yet.");
    })();
    return () => { cancelled = true; };
  }, [params.id]);

  const isDirectMp4 = active?.provider === "other_approved";

  return (
    <main className="min-h-screen bg-[#080b14] px-4 py-8 text-white sm:px-8">
      <div className="mx-auto max-w-6xl">
        <a href="/" className="text-sm font-semibold text-red-300 hover:text-red-200">← CINEMORA Home</a>
        <h1 className="mt-5 text-2xl font-black sm:text-3xl">{title?.title || "CINEMORA Player"}</h1>
        <div className="mt-5 overflow-hidden rounded-2xl border border-white/10 bg-black">
          {active ? isDirectMp4 ? (
            <video key={active.id} src={active.embed_url} controls playsInline preload="metadata" className="aspect-video w-full" onError={() => setPlaybackError("This MP4 source could not be played. It may be unavailable, blocked, or encoded in a format your browser does not support. Try another approved source if one is available.")} onPlaying={() => setPlaybackError("")} />
          ) : (
            <iframe key={active.id} src={active.embed_url} title={title?.title || "CINEMORA video player"} className="aspect-video w-full" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
          ) : <div className="flex aspect-video items-center justify-center p-6 text-center text-gray-400">{message}</div>}
        </div>
        {playbackError && <p role="alert" className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">{playbackError}</p>}
        {sources.length > 1 && <div className="mt-5 flex flex-wrap gap-2">{sources.map(s => <button key={s.id} onClick={() => { setActive(s); setPlaybackError(""); }} className={`rounded-lg border px-4 py-2 text-sm ${active?.id === s.id ? "border-red-500 bg-red-600" : "border-white/15 bg-white/5"}`}>{s.source_label}</button>)}</div>}
        <p className="mt-4 text-xs text-gray-500">Playback is provided by the external source. Availability, formats, and embedding are controlled by that provider.</p>
      </div>
    </main>
  );
}
