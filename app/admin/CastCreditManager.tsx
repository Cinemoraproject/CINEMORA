"use client";

import { FormEvent, useState } from "react";

type SearchResult = { id: string; label: string; description: string; sourceUrl: string };
export type CastCreditDraft = {
  wikidataId: string;
  name: string;
  description: string;
  birthDate: string | null;
  sourceUrl: string;
  profileImageUrl: string | null;
  profileImageSourceUrl: string | null;
  profileImageLicense: string | null;
  profileImageAttribution: string | null;
  characterName: string;
};

export default function CastCreditManager({
  credits,
  onChange,
}: {
  credits: CastCreditDraft[];
  onChange: (credits: CastCreditDraft[]) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (query.trim().length < 2) return;
    setLoading(true);
    setMessage("");
    setResults([]);
    try {
      const response = await fetch(`/api/people-search?q=${encodeURIComponent(query.trim())}`);
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || "People search failed.");
      setResults(data.results || []);
      if (!data.results?.length) setMessage("No Wikidata people found. You can keep a name in the legacy Cast Members field.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "People search failed.");
    } finally {
      setLoading(false);
    }
  }

  async function addPerson(result: SearchResult) {
    if (credits.some((credit) => credit.wikidataId === result.id)) {
      setMessage("This person is already in the cast list.");
      return;
    }
    setLoading(true);
    setMessage(`Checking ${result.label} and portrait licensing...`);
    try {
      const response = await fetch(`/api/people-search?id=${encodeURIComponent(result.id)}`);
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || "Could not load this person.");
      const image = data.profileImage;
      onChange([...credits, {
        wikidataId: data.id,
        name: data.name || result.label,
        description: data.description || "",
        birthDate: data.birthDate || null,
        sourceUrl: data.sourceUrl || result.sourceUrl,
        profileImageUrl: image?.allowedByPolicy ? image.url : null,
        profileImageSourceUrl: image?.sourceUrl || null,
        profileImageLicense: image?.license || null,
        profileImageAttribution: image?.attribution || null,
        characterName: "",
      }]);
      setMessage(data.imageNote || "Person added. Profile and portrait still require admin review.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not add this person.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-xl border border-red-500/20 bg-black/20 p-4">
      <div className="mb-3">
        <h4 className="font-bold text-red-300">Actor & Actress credits</h4>
        <p className="mt-1 text-xs leading-5 text-gray-400">
          Find a person in Wikidata, preview a Commons portrait with its license, and attach the selected person to this title. New profiles and photos remain pending admin approval.
        </p>
      </div>
      <form onSubmit={search} className="flex flex-col gap-2 sm:flex-row">
        <input value={query} onChange={(event) => setQuery(event.target.value)} minLength={2} maxLength={100}
          placeholder="Search actor or actress name..."
          className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/30 p-3" />
        <button type="submit" disabled={loading || query.trim().length < 2}
          className="rounded-lg bg-red-600 px-5 py-3 font-semibold disabled:opacity-50">
          {loading ? "Loading..." : "Search people"}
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
              <button type="button" disabled={loading || credits.some((credit) => credit.wikidataId === result.id)}
                onClick={() => addPerson(result)} className="rounded-lg border border-white/20 px-4 py-2 text-sm font-semibold hover:border-red-500 disabled:opacity-50">
                {credits.some((credit) => credit.wikidataId === result.id) ? "Added" : "Preview & add"}
              </button>
            </article>
          ))}
        </div>
      )}
      {credits.length > 0 && (
        <div className="mt-5 space-y-3">
          <h5 className="font-semibold">Selected cast · {credits.length}</h5>
          {credits.map((credit, index) => (
            <article key={credit.wikidataId} className="flex flex-col gap-3 rounded-lg border border-white/10 bg-white/5 p-3 sm:flex-row">
              {credit.profileImageUrl ? (
                <img src={credit.profileImageUrl} alt={credit.name} className="h-20 w-16 rounded-lg object-cover" />
              ) : (
                <div className="flex h-20 w-16 items-center justify-center rounded-lg bg-slate-800 text-xl font-bold text-slate-400">{credit.name.slice(0,1)}</div>
              )}
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{credit.name} <span className="text-xs text-gray-500">{credit.wikidataId}</span></p>
                {credit.profileImageLicense && <p className="mt-1 text-xs text-gray-400">Photo license: {credit.profileImageLicense}</p>}
                {credit.profileImageAttribution && <p className="mt-1 text-xs text-gray-500">{credit.profileImageAttribution}</p>}
                {credit.profileImageSourceUrl && <a href={credit.profileImageSourceUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs text-red-300 underline">Portrait source</a>}
                <input value={credit.characterName} onChange={(event) => onChange(credits.map((item, itemIndex) => itemIndex === index ? { ...item, characterName: event.target.value } : item))}
                  placeholder="Character name (optional)" className="mt-2 w-full rounded-lg border border-white/10 bg-black/30 p-2 text-sm" />
              </div>
              <button type="button" onClick={() => onChange(credits.filter((_, itemIndex) => itemIndex !== index))}
                className="self-start rounded-lg border border-white/15 px-3 py-2 text-xs text-gray-300 hover:border-red-500">Remove</button>
            </article>
          ))}
        </div>
      )}
      <p className="mt-3 text-xs text-gray-500">
        Portraits are only suggested when Commons metadata reports CC0, Public Domain, CC BY or CC BY-SA without NC/ND restrictions. Admin approval is still required before public display.
      </p>
    </section>
  );
}
