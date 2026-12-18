"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "../lib/supabase/client";

type SearchResult = { id: string; label: string; description: string; sourceUrl: string };
type PersonDraft = {
  id: string; name: string; description: string; birthDate: string | null;
  deathDate: string | null; imageFile: string; sourceUrl: string; isHuman: boolean; occupations: string[];
};
type CommonsResult = {
  title: string; imageUrl: string; sourcePageUrl: string; creator: string;
  license: string; licenseUrl: string; attributionText: string; hasLicenseMetadata: boolean;
};
type PersonRow = {
  id: string; name: string; slug: string; wikidata_id: string; status: string;
  person_assets?: Array<{ id: string; asset_url: string; creator_name: string | null;
    license_code: string | null; license_url: string | null; source_page_url: string | null;
    attribution_text: string | null; review_status: string }>;
};

function slugify(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70);
}
function validUrl(value: string) {
  try { const url = new URL(value); return url.protocol === "https:" || url.protocol === "http:"; }
  catch { return false; }
}

export default function PeopleManager() {
  const supabase = useMemo(() => createClient(), []);
  const [contents, setContents] = useState<Array<{ id: string; title: string }>>([]);
  const [people, setPeople] = useState<PersonRow[]>([]);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [draft, setDraft] = useState<PersonDraft | null>(null);
  const [commonsQuery, setCommonsQuery] = useState("");
  const [commonsResults, setCommonsResults] = useState<CommonsResult[]>([]);
  const [portrait, setPortrait] = useState<CommonsResult | null>(null);
  const [contentId, setContentId] = useState("");
  const [characterName, setCharacterName] = useState("");
  const [creditOrder, setCreditOrder] = useState("0");
  const [roleType, setRoleType] = useState<"actor" | "voice_actor">("actor");
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const [contentResult, peopleResult] = await Promise.all([
      supabase.from("contents").select("id,title").order("title"),
      supabase.from("people").select("*, person_assets(*)").order("created_at", { ascending: false }),
    ]);
    if (contentResult.error) setMessage(contentResult.error.message);
    else setContents(contentResult.data || []);
    if (peopleResult.error) setMessage(peopleResult.error.message);
    else setPeople((peopleResult.data || []) as PersonRow[]);
    setLoading(false);
  }, [supabase]);

  useEffect(() => { void load(); }, [load]);

  async function searchPeople(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (query.trim().length < 2) return;
    setSearching(true); setMessage(""); setResults([]); setDraft(null); setPortrait(null); setCommonsResults([]);
    try {
      const response = await fetch(`/api/people-search?q=${encodeURIComponent(query.trim())}`);
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.error || "Wikidata search failed.");
      setResults(payload.results || []);
      if (!payload.results?.length) setMessage("No Wikidata matches found.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Person search failed.");
    } finally { setSearching(false); }
  }

  async function selectPerson(id: string) {
    setSearching(true); setMessage("");
    try {
      const response = await fetch(`/api/people-search?id=${encodeURIComponent(id)}`);
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.error || "Could not load person record.");
      setDraft(payload as PersonDraft);
      setCommonsQuery(payload.name || "");
      setResults([]);
      setMessage("Wikidata identity loaded. Verify the person before adding a profile.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Person lookup failed.");
    } finally { setSearching(false); }
  }

  async function searchCommons(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (commonsQuery.trim().length < 2) return;
    setSearching(true); setCommonsResults([]); setMessage("");
    try {
      const response = await fetch(`/api/commons-artwork?q=${encodeURIComponent(commonsQuery.trim())}`);
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.error || "Commons search failed.");
      setCommonsResults(payload.results || []);
      if (!payload.results?.length) setMessage("No Commons images found. A profile can be created without a portrait.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Commons search failed.");
    } finally { setSearching(false); }
  }

  async function savePerson() {
    if (!draft) return;
    if (!draft.isHuman) { setMessage("This Wikidata item is not identified as a human person. Choose a verified actor/actress record."); return; }
    if (portrait && (!portrait.hasLicenseMetadata || !portrait.creator || !portrait.license ||
      !portrait.licenseUrl || !portrait.sourcePageUrl || !portrait.attributionText ||
      !validUrl(portrait.sourcePageUrl) || !validUrl(portrait.licenseUrl))) {
      setMessage("Portrait cannot be queued: complete source, creator, license and attribution evidence is required.");
      return;
    }
    const order = Number(creditOrder);
    if (!Number.isInteger(order) || order < 0) { setMessage("Credit order must be a non-negative whole number."); return; }

    setSaving(true); setMessage("");
    const slug = `${slugify(draft.name) || "person"}-${draft.id.toLowerCase()}`;
    const { data: person, error } = await supabase.from("people").insert({
      wikidata_id: draft.id, slug, name: draft.name, description: draft.description || null,
      birth_date: draft.birthDate, death_date: draft.deathDate,
      metadata_source_url: draft.sourceUrl, metadata_license: "CC0",
      metadata_attribution: "Wikidata contributors (CC0)", status: "pending",
    }).select("id").single();
    if (error || !person) {
      setMessage(error?.code === "23505" ? "This Wikidata person already exists in CINEMORA." : error?.message || "Could not save person.");
      setSaving(false); return;
    }

    const notices: string[] = [];
    if (portrait) {
      const { error: assetError } = await supabase.from("person_assets").insert({
        person_id: person.id, asset_url: portrait.imageUrl, source_provider: "Wikimedia Commons",
        source_page_url: portrait.sourcePageUrl, creator_name: portrait.creator,
        license_code: portrait.license, license_url: portrait.licenseUrl,
        attribution_text: portrait.attributionText, review_status: "pending", is_primary: true,
      });
      if (assetError) notices.push(`Portrait was not queued: ${assetError.message}`);
    }

    if (contentId) {
      const { error: creditError } = await supabase.from("content_cast").insert({
        content_id: contentId, person_id: person.id,
        character_name: characterName.trim() || null, credit_order: order, role_type: roleType,
      });
      if (creditError) notices.push(`Cast credit was not linked: ${creditError.message}`);
    }

    setMessage(notices.length
      ? `Profile saved for review. ${notices.join(" ")}`
      : "Person profile added to review. It is not public until an admin publishes it; the portrait remains pending separately.");
    setDraft(null); setPortrait(null); setCommonsResults([]); setContentId(""); setCharacterName(""); setCreditOrder("0"); setRoleType("actor");
    await load(); setSaving(false);
  }

  async function updatePersonStatus(person: PersonRow, status: "published" | "rejected") {
    const { error } = await supabase.from("people").update({ status, updated_at: new Date().toISOString() }).eq("id", person.id);
    setMessage(error ? error.message : `Profile ${status}.`);
    if (!error) await load();
  }

  async function updatePortraitStatus(person: PersonRow, assetId: string, status: "approved" | "rejected") {
    const asset = person.person_assets?.find((item) => item.id === assetId);
    if (!asset) return;
    if (status === "approved" && (!asset.source_page_url || !asset.creator_name || !asset.license_code ||
      !asset.license_url || !asset.attribution_text || !validUrl(asset.source_page_url) || !validUrl(asset.license_url))) {
      setMessage("Portrait approval blocked: source, creator, license, license URL and attribution are required.");
      return;
    }
    const { error } = await supabase.from("person_assets")
      .update({ review_status: status, updated_at: new Date().toISOString() }).eq("id", assetId);
    setMessage(error ? error.message : `Portrait ${status}.`);
    if (!error) await load();
  }

  async function addCredit(person: PersonRow) {
    if (!contentId) { setMessage("Choose a CINEMORA title before linking this person."); return; }
    const order = Number(creditOrder);
    if (!Number.isInteger(order) || order < 0) { setMessage("Credit order must be a non-negative whole number."); return; }
    const { error } = await supabase.from("content_cast").insert({
      content_id: contentId,
      person_id: person.id,
      character_name: characterName.trim() || null,
      credit_order: order,
      role_type: roleType,
    });
    setMessage(error?.code === "23505" ? "This person is already linked to that title for this credit type." : error ? error.message : `Cast credit linked to ${person.name}.`);
    if (!error) { setContentId(""); setCharacterName(""); setCreditOrder("0"); setRoleType("actor"); }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-white/10 bg-white/5 p-5">
        <h3 className="text-lg font-bold">Actor & Actress Universe</h3>
        <p className="mt-1 text-sm leading-6 text-gray-400">
          Match a person to a Wikidata identity, optionally find a portrait on Wikimedia Commons, and link the person to a catalog title. Profiles and portraits have separate review states; no image is published automatically.
        </p>
        <form onSubmit={searchPeople} className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input value={query} onChange={(event) => setQuery(event.target.value)} minLength={2} maxLength={100}
            placeholder="Search actor, actress or voice actor..." className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/30 p-3" />
          <button disabled={searching || query.trim().length < 2} className="rounded-lg bg-red-600 px-5 py-3 font-semibold disabled:opacity-50">
            {searching ? "Searching..." : "Search Wikidata"}
          </button>
        </form>
        {results.length > 0 && <div className="mt-4 space-y-2">
          {results.map((item) => <article key={item.id} className="flex flex-col gap-3 rounded-lg border border-white/10 p-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1"><b>{item.label}</b><p className="text-xs text-gray-400">{item.id} · {item.description}</p>
              <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-red-300 underline">Wikidata record</a></div>
            <button type="button" onClick={() => selectPerson(item.id)} disabled={searching} className="rounded-lg border border-white/20 px-4 py-2 text-sm">Select person</button>
          </article>)}
        </div>}
        {draft && <div className="mt-5 space-y-4 rounded-xl border border-red-500/30 bg-black/20 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h4 className="text-xl font-bold">{draft.name}</h4><p className="text-xs text-gray-400">{draft.id} · Wikidata CC0</p>
              <p className="mt-2 max-w-2xl text-sm text-gray-300">{draft.description || "No biography description available."}</p>
              <p className="mt-1 text-xs text-gray-500">{draft.birthDate || "Birth date not recorded"}{draft.deathDate ? ` – ${draft.deathDate}` : ""}</p>
              <p className={`mt-2 text-xs ${draft.isHuman ? "text-green-300" : "text-amber-300"}`}>{draft.isHuman ? "Wikidata identifies this item as a human." : "Warning: Wikidata does not identify this item as a human person."}</p></div>
            <a href={draft.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-red-300 underline">Verify source</a>
          </div>
          <form onSubmit={searchCommons} className="flex flex-col gap-2 sm:flex-row">
            <input value={commonsQuery} onChange={(event) => setCommonsQuery(event.target.value)} placeholder="Search Commons portrait..." className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/30 p-3" />
            <button disabled={searching || commonsQuery.trim().length < 2} className="rounded-lg border border-white/20 px-4 py-3 text-sm">Find portrait</button>
          </form>
          {commonsResults.length > 0 && <div className="grid gap-3 sm:grid-cols-2">
            {commonsResults.map((item) => <article key={item.sourcePageUrl} className="overflow-hidden rounded-lg border border-white/10 p-3">
              <img src={item.imageUrl} alt="" loading="lazy" className="h-40 w-full rounded object-contain bg-black/30" />
              <p className="mt-2 text-sm font-semibold">{item.title}</p><p className="text-xs text-gray-400">{item.creator || "Creator not identified"} · {item.license || "License missing"}</p>
              {!item.hasLicenseMetadata && <p className="mt-1 text-xs text-amber-300">Manual license check required</p>}
              <a href={item.sourcePageUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs text-red-300 underline">Open file license</a>
              <button type="button" onClick={() => { setPortrait(item); setCommonsResults([]); }} disabled={!item.hasLicenseMetadata} className="mt-3 w-full rounded-lg border border-white/20 px-3 py-2 text-sm disabled:opacity-40">Select portrait for review</button>
            </article>)}
          </div>}
          {portrait && <div className="flex items-center gap-3 rounded-lg border border-green-500/30 p-3">
            <img src={portrait.imageUrl} alt="" className="h-16 w-14 rounded object-cover" />
            <div className="min-w-0 flex-1"><p className="text-sm font-semibold">Portrait selected · {portrait.license}</p><p className="text-xs text-gray-400">{portrait.creator}</p></div>
            <button type="button" onClick={() => setPortrait(null)} className="text-xs text-red-300">Remove</button>
          </div>}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs text-gray-400">Link to catalog title (optional)
              <select value={contentId} onChange={(event) => setContentId(event.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-[#101522] p-3 text-sm text-white">
                <option value="">No title selected</option>{contents.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
              </select>
            </label>
            <label className="text-xs text-gray-400">Character / role name (optional)
              <input value={characterName} onChange={(event) => setCharacterName(event.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 p-3 text-sm text-white" placeholder="Character name" />
            </label>
          </div>
          <label className="block text-xs text-gray-400">Credit type
            <select value={roleType} onChange={(event) => setRoleType(event.target.value as "actor" | "voice_actor")} className="mt-1 w-full rounded-lg border border-white/10 bg-[#101522] p-3 text-sm text-white">
              <option value="actor">Actor / Actress</option>
              <option value="voice_actor">Anime / Animation voice actor</option>
            </select>
          </label>
          <label className="block text-xs text-gray-400">Cast billing order
            <input type="number" min="0" value={creditOrder} onChange={(event) => setCreditOrder(event.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 p-3 text-sm text-white" />
          </label>
          <button type="button" onClick={savePerson} disabled={saving || !draft.isHuman} className="w-full rounded-lg bg-red-600 py-3 font-bold disabled:opacity-50">{saving ? "Saving..." : "Add profile to review"}</button>
        </div>}
        {message && <p role="status" className="mt-4 text-sm text-gray-300">{message}</p>}
      </section>

      <section className="rounded-xl border border-white/10 bg-white/5 p-5">
        <div className="flex items-center justify-between gap-3"><h3 className="text-lg font-bold">People & portrait review</h3><span className="text-xs text-gray-500">{people.length} profiles</span></div>
        {loading ? <p className="py-6 text-gray-400">Loading people...</p> : people.length === 0 ? <p className="py-6 text-gray-400">No people profiles yet.</p> :
          <div className="mt-4 space-y-3">{people.map((person) => {
            const assets = person.person_assets || [];
            const primary = assets.find((asset) => asset.review_status === "approved") || assets[0];
            return <article key={person.id} className="rounded-lg border border-white/10 bg-black/20 p-3">
              <div className="flex flex-wrap items-center gap-3">
                {primary && <img src={primary.asset_url} alt="" className="h-16 w-14 rounded object-cover" />}
                <div className="min-w-0 flex-1"><b>{person.name}</b><p className="text-xs text-gray-400">{person.wikidata_id} · Profile: {person.status}</p>
                  <a href={`/people/${person.slug}`} target="_blank" rel="noopener noreferrer" className="text-xs text-red-300 underline">Open profile</a></div>
                {person.status !== "published" && <button type="button" onClick={() => updatePersonStatus(person, "published")} className="rounded bg-green-700 px-3 py-2 text-xs font-semibold">Publish profile</button>}
                {person.status !== "rejected" && <button type="button" onClick={() => updatePersonStatus(person, "rejected")} className="rounded bg-red-900 px-3 py-2 text-xs font-semibold">Reject</button>}
              </div>
              {assets.map((asset) => <div key={asset.id} className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
                <span className="flex-1 text-xs text-gray-400">Portrait · {asset.license_code || "License missing"} · {asset.review_status}</span>
                {asset.review_status !== "approved" && <button type="button" onClick={() => updatePortraitStatus(person, asset.id, "approved")} className="rounded border border-green-500/40 px-3 py-1.5 text-xs">Approve portrait</button>}
                {asset.review_status !== "rejected" && <button type="button" onClick={() => updatePortraitStatus(person, asset.id, "rejected")} className="rounded border border-red-500/40 px-3 py-1.5 text-xs">Reject portrait</button>}
                {asset.source_page_url && <a href={asset.source_page_url} target="_blank" rel="noopener noreferrer" className="text-xs text-red-300 underline">Source</a>}
              </div>)}
              <div className="mt-4 grid gap-2 border-t border-white/10 pt-3 sm:grid-cols-2">
                <label className="text-xs text-gray-400">Add this person to a CINEMORA title
                  <select value={contentId} onChange={(event) => setContentId(event.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-[#101522] p-2 text-sm text-white">
                    <option value="">Choose title...</option>{contents.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
                  </select>
                </label>
                <label className="text-xs text-gray-400">Character / role
                  <input value={characterName} onChange={(event) => setCharacterName(event.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 p-2 text-sm text-white" placeholder="Optional character name" />
                </label>
                <label className="text-xs text-gray-400">Credit type
                  <select value={roleType} onChange={(event) => setRoleType(event.target.value as "actor" | "voice_actor")} className="mt-1 w-full rounded-lg border border-white/10 bg-[#101522] p-2 text-sm text-white">
                    <option value="actor">Actor / Actress</option><option value="voice_actor">Voice actor</option>
                  </select>
                </label>
                <label className="text-xs text-gray-400">Billing order
                  <input type="number" min="0" value={creditOrder} onChange={(event) => setCreditOrder(event.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 p-2 text-sm text-white" />
                </label>
                <button type="button" onClick={() => addCredit(person)} disabled={!contentId || saving} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold sm:col-span-2">Link person to selected title</button>
              </div>
            </article>;
          })}</div>}
      </section>
    </div>
  );
}
