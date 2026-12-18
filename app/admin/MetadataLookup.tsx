"use client";

import { FormEvent, useState } from "react";

export type WikidataDraft = {
  id: string;
  title: string;
  originalTitle: string;
  description: string;
  releaseYear: number | null;
  countries: { id: string; name: string; code: string }[];
  originalLanguage: { id: string; name: string; code: string };
  spokenLanguages: { id: string; name: string; code: string }[];
  directors: string[];
  cast: string[];
  genres: string[];
  commonsFile: string;
  sourceUrl: string;
};

type SearchResult = {
  id: string;
  label: string;
  description: string;
  sourceUrl: string;
};

export default function MetadataLookup({ onImport }: { onImport: (draft: WikidataDraft) => void }) {
  const [query, setQuery] = useState("");
  const [searchLanguage, setSearchLanguage] = useState("en");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState("");
  const [importing, setImporting] = useState("");
  const [message, setMessage] = useState("");

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (query.trim().length < 2) return;
    setLoading(true);
    setMessage("");
    setResults([]);
    try {
      const response = await fetch(`/api/metadata-search?q=${encodeURIComponent(query.trim())}&lang=${searchLanguage}`);
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || "Wikidata search failed.");
      setResults(data.results || []);
      if (!data.results?.length) setMessage("No Wikidata matches found. You can still enter metadata manually.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Metadata search failed.");
    } finally {
      setLoading(false);
    }
  }

  async function useResult(id: string) {
    setSelected(id);
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch(`/api/metadata-search?id=${encodeURIComponent(id)}`);
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || "Could not load this Wikidata record.");
      onImport(data as WikidataDraft);
      setMessage(`Loaded ${data.title || id}. Review every field before saving or publishing.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load metadata.");
    } finally {
      setLoading(false);
      setSelected("");
    }
  }

  async function importToPending(id: string) {
    setImporting(id);
    setMessage("");
    try {
      const response = await fetch("/api/catalog-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || "Could not import this title.");
      setMessage(`Added "${data.content.title}" to Pending Approval. No artwork was imported and Auto-Publish remains off for this record.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Catalog import failed.");
    } finally {
      setImporting("");
    }
  }

  return (
    <section className="rounded-xl border border-white/10 bg-black/20 p-4">
      <div className="mb-3">
        <h4 className="font-bold text-red-300">Free metadata lookup · Wikidata</h4>
        <p className="mt-1 text-xs leading-5 text-gray-400">
          Search factual catalog metadata under CC0. Results are suggestions only; verify the match before saving.
        </p>
      </div>
      <form onSubmit={search} className="flex flex-col gap-2 sm:flex-row">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          minLength={2}
          maxLength={100}
          placeholder="Search a movie, series, anime or documentary..."
          className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/30 p-3"
        />
        <select
          aria-label="Wikidata search language"
          value={searchLanguage}
          onChange={(event) => setSearchLanguage(event.target.value)}
          className="rounded-lg border border-white/10 bg-[#101522] px-3 py-3 text-sm"
        >
          <option value="en">English</option>
          <option value="bn">বাংলা</option>
          <option value="ja">日本語</option>
          <option value="ko">한국어</option>
          <option value="zh">中文</option>
          <option value="hi">हिन्दी</option>
          <option value="ar">العربية</option>
          <option value="ru">Русский</option>
          <option value="fr">Français</option>
          <option value="es">Español</option>
        </select>
        <button type="submit" disabled={loading || !!importing || query.trim().length < 2} className="rounded-lg bg-red-600 px-5 py-3 font-semibold disabled:opacity-50">
          {loading ? "Searching..." : "Search Wikidata"}
        </button>
      </form>
      {message && <p role="status" className="mt-3 text-sm text-gray-300">{message}</p>}
      {results.length > 0 && (
        <div className="mt-4 space-y-2">
          {results.map((result) => (
            <article key={result.id} className="flex flex-col gap-3 rounded-lg border border-white/10 bg-white/5 p-3 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{result.label} <span className="ml-1 text-xs text-gray-500">{result.id}</span></p>
                {result.description && <p className="mt-1 text-sm text-gray-400">{result.description}</p>}
                <a href={result.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs text-red-300 underline">Wikidata source</a>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={loading || !!importing} onClick={() => useResult(result.id)} className="rounded-lg border border-white/20 px-4 py-2 text-sm font-semibold hover:border-red-500 disabled:opacity-50">
                  {selected === result.id ? "Loading..." : "Use metadata"}
                </button>
                <button type="button" disabled={loading || !!importing} onClick={() => importToPending(result.id)} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold hover:bg-red-500 disabled:opacity-50">
                  {importing === result.id ? "Importing..." : "Import to Pending"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
      <p className="mt-3 text-xs text-gray-500">
        Direct import accepts only confidently identified media records, creates a pending catalog entry, and never imports artwork. Portrait/poster files require separate license review.
      </p>
    </section>
  );
}
