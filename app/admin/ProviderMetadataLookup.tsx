"use client";

import { FormEvent, useState } from "react";
import { createClient } from "../lib/supabase/client";

type Provider = "anilist" | "tvmaze";
type Candidate = {
  provider_id: string;
  title: string;
  description?: string;
  format?: string;
  type?: string;
  genres?: string[];
  source_url?: string;
};
export type CatalogMetadataDraft = {
  provider: Provider;
  providerId: string;
  title: string;
  originalTitle: string;
  description: string;
  releaseYear: number | null;
  category: "Anime" | "TV Shows";
  contentType: "Series";
  genres: string[];
  runtimeMinutes: number | null;
  language: string;
  originalLanguage: string;
  countryCode: string;
  rating: number | null;
  sourceUrl: string;
  license: string;
  attribution: string;
};

export default function ProviderMetadataLookup({
  onImport,
}: {
  onImport: (draft: CatalogMetadataDraft) => void;
}) {
  const supabase = createClient();
  const [provider, setProvider] = useState<Provider>("anilist");
  const [query, setQuery] = useState("");
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (query.trim().length < 2) return;
    setLoading(true);
    setMessage("");
    setCandidates([]);
    const { data, error } = await supabase.functions.invoke("catalog-metadata-enrichment", {
      body: { provider, action: "search", title: query.trim() },
    });
    if (error || !data?.success) {
      setMessage(data?.error || error?.message || "Provider search failed.");
    } else {
      setCandidates((data.candidates || []) as Candidate[]);
      setMessage(data.candidates?.length ? "Select the exact record to preview its metadata." : "No matching records found.");
    }
    setLoading(false);
  }

  async function previewAndImport(candidate: Candidate) {
    setLoading(true);
    setMessage("Loading the selected provider record...");
    const { data, error } = await supabase.functions.invoke("catalog-metadata-enrichment", {
      body: { provider, action: "preview", provider_id: candidate.provider_id },
    });
    if (error || !data?.success || !data.metadata) {
      setMessage(data?.error || error?.message || "Could not load provider record.");
      setLoading(false);
      return;
    }

    const item = data.metadata;
    const isAniList = provider === "anilist";
    const year = isAniList ? item.start_date?.year : Number(String(item.premiered || "").slice(0, 4)) || null;
    const runtime = isAniList ? item.episode_duration_minutes : item.runtime_minutes;
    const rating = isAniList
      ? (typeof item.average_score === "number" ? Math.round((item.average_score / 10) * 10) / 10 : null)
      : (typeof item.rating === "number" ? item.rating : null);
    const draft: CatalogMetadataDraft = {
      provider,
      providerId: String(item.provider_id),
      title: item.title || candidate.title,
      originalTitle: isAniList ? item.titles?.native || item.titles?.romaji || "" : "",
      description: item.description || item.summary || "",
      releaseYear: Number.isInteger(year) ? year : null,
      category: isAniList ? "Anime" : "TV Shows",
      contentType: "Series",
      genres: Array.isArray(item.genres) ? item.genres : [],
      runtimeMinutes: Number.isInteger(runtime) ? runtime : null,
      language: isAniList ? "" : (item.language || ""),
      originalLanguage: "",
      countryCode: isAniList ? (item.country_of_origin || "") : (item.origin_country_code || ""),
      rating,
      sourceUrl: item.source_url || "",
      license: isAniList
        ? "Not specified — review AniList terms before reuse"
        : "CC BY-SA 4.0 — ShareAlike compatibility review required",
      attribution: isAniList
        ? "Source: AniList (link to provider record); reuse terms require review"
        : "Data provided by TVmaze; licensed under CC BY-SA; link to source record",
    };
    onImport(draft);
    setMessage("Metadata copied into the form. Review every field and licensing terms before saving.");
    setLoading(false);
  }

  return (
    <section className="rounded-xl border border-red-500/20 bg-black/20 p-4">
      <div className="mb-3">
        <h4 className="font-bold text-red-300">Anime & TV metadata lookup · AniList / TVmaze</h4>
        <p className="mt-1 text-xs leading-5 text-gray-400">
          Search, preview and manually import selected metadata. Nothing is published automatically; posters and artwork are never imported here.
        </p>
      </div>
      <form onSubmit={search} className="flex flex-col gap-2 sm:flex-row">
        <select
          value={provider}
          onChange={(event) => { setProvider(event.target.value as Provider); setCandidates([]); setMessage(""); }}
          className="rounded-lg border border-white/10 bg-[#101522] px-3 py-3 text-sm"
          aria-label="Metadata provider"
        >
          <option value="anilist">AniList · Anime</option>
          <option value="tvmaze">TVmaze · TV / Series</option>
        </select>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          minLength={2}
          maxLength={180}
          placeholder="Search title..."
          className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/30 p-3"
        />
        <button type="submit" disabled={loading || query.trim().length < 2} className="rounded-lg bg-red-600 px-5 py-3 font-semibold disabled:opacity-50">
          {loading ? "Loading..." : "Search"}
        </button>
      </form>
      {message && <p role="status" className="mt-3 text-sm text-gray-300">{message}</p>}
      {candidates.length > 0 && (
        <div className="mt-4 space-y-2">
          {candidates.map((candidate) => (
            <article key={candidate.provider_id} className="flex flex-col gap-3 rounded-lg border border-white/10 bg-white/5 p-3 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{candidate.title} <span className="ml-1 text-xs text-gray-500">#{candidate.provider_id}</span></p>
                <p className="mt-1 line-clamp-2 text-sm text-gray-400">{candidate.description || candidate.format || candidate.type || "Provider record"}</p>
                {candidate.source_url && <a href={candidate.source_url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs text-red-300 underline">Open source record</a>}
              </div>
              <button type="button" disabled={loading} onClick={() => previewAndImport(candidate)} className="rounded-lg border border-white/20 px-4 py-2 text-sm font-semibold hover:border-red-500 disabled:opacity-50">
                Preview & use
              </button>
            </article>
          ))}
        </div>
      )}
      <p className="mt-3 text-xs text-gray-500">
        AniList reuse terms need review. TVmaze attribution and ShareAlike conditions apply. Provider ratings are imported as suggestions; verify before saving.
      </p>
    </section>
  );
}
