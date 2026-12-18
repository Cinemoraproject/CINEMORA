
"use client";

import SeriesManager from "./SeriesManager";
import DiscoveryManager from "./DiscoveryManager";
import MetadataLookup, { type WikidataDraft } from "./MetadataLookup";
import ArtworkManager from "./ArtworkManager";
import CastCreditManager, { type CastCreditDraft } from "./CastCreditManager";
import PeopleManager from "./PeopleManager";

import { useEffect, useState } from "react";
import { createClient } from "../lib/supabase/client";

type Content = {
  id: string;
  title: string;
  slug: string;
  content_type: string;
  category: string | null;
  release_year: number | null;
  genre: string | null;
  rating: number | null;
  poster_url: string | null;
  backdrop_url: string | null;
  story: string | null;
  trailer_url: string | null;
  director: string | null;
  cast_members: string[] | null;
  runtime: string | null;
  language: string | null;
  original_title: string | null;
  original_language: string | null;
  origin_country_codes: string[] | null;
  spoken_languages: string[] | null;
  metadata_source: string | null;
  external_id: string | null;
  metadata_source_url: string | null;
  metadata_license: string | null;
  metadata_attribution: string | null;
  status: string;
  created_at: string;
};

const emptyForm = {
  title: "",
  type: "Movie",
  category: "Movies",
  year: "",
  genre: "",
  rating: "",
  poster: "",
  backdrop: "",
  story: "",
  trailer: "",
  director: "",
  cast: "",
  runtime: "",
  language: "English",
  originalTitle: "",
  originalLanguage: "",
  originCountries: "",
  spokenLanguages: "",
  metadataSource: "",
  externalId: "",
  metadataSourceUrl: "",
  metadataLicense: "",
  metadataAttribution: "",
};

type FormData = typeof emptyForm;

const categories = [
  "Movies",
  "Series",
  "Anime",
  "Drama",
  "TV Shows",
  "Documentary",
];

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState("Dashboard");
  const [contents, setContents] = useState<Content[]>([]);
  const [form, setForm] = useState<FormData>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [castCredits, setCastCredits] = useState<CastCreditDraft[]>([]);
  const [castCreditsReady, setCastCreditsReady] = useState(true);

  const supabase = createClient();

  async function loadContents() {
    setLoading(true);

    const { data, error } = await supabase
      .from("contents")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setMessage(error.message);
    } else {
      setContents((data || []) as Content[]);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadContents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function updateField(
    field: keyof FormData,
    value: string
  ) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function applyWikidataDraft(draft: WikidataDraft) {
    setForm((previous) => ({
      ...previous,
      title: draft.title || previous.title,
      originalTitle: draft.originalTitle || previous.originalTitle,
      originalLanguage: draft.originalLanguage?.code || previous.originalLanguage,
      originCountries: draft.countries?.map((country) => country.code).filter(Boolean).join(", ") || previous.originCountries,
      spokenLanguages: draft.spokenLanguages?.map((language) => language.code).filter(Boolean).join(", ") || draft.originalLanguage?.code || previous.spokenLanguages,
      year: draft.releaseYear ? String(draft.releaseYear) : previous.year,
      story: draft.description || previous.story,
      genre: draft.genres?.join(", ") || previous.genre,
      director: draft.directors?.join(", ") || previous.director,
      cast: draft.cast?.join(", ") || previous.cast,
      metadataSource: "Wikidata",
      externalId: draft.id,
      metadataSourceUrl: draft.sourceUrl,
      metadataLicense: "CC0",
      metadataAttribution: "Wikidata contributors (CC0)",
    }));
    setMessage("Wikidata metadata loaded. Review every field before saving.");
  }

  function makeSlug(title: string) {
    return (
      title
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") +
      "-" +
      Date.now()
    );
  }

  async function saveContent(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const title = form.title.trim();
    const year = form.year ? Number(form.year) : null;
    const rating = form.rating ? Number(form.rating) : null;
    const imageAndTrailerUrls = [form.poster, form.backdrop, form.trailer, form.metadataSourceUrl].filter(Boolean);
    const hasInvalidUrl = imageAndTrailerUrls.some((value) => {
      try {
        const url = new URL(value);
        return url.protocol !== "https:" && url.protocol !== "http:";
      } catch {
        return true;
      }
    });

    if (!title) {
      setMessage("Please enter a content title.");
      return;
    }

    if (year !== null && (!Number.isInteger(year) || year < 1888 || year > 2100)) {
      setMessage("Release year must be a whole number between 1888 and 2100.");
      return;
    }

    if (rating !== null && (!Number.isFinite(rating) || rating < 0 || rating > 10)) {
      setMessage("Rating must be between 0 and 10.");
      return;
    }

    if (hasInvalidUrl) {
      setMessage("Poster, backdrop, trailer, and metadata source links must use a valid HTTP or HTTPS URL.");
      return;
    }

    const countryCodes = form.originCountries.split(",").map((code) => code.trim()).filter(Boolean);
    const languageCodes = form.spokenLanguages.split(",").map((code) => code.trim()).filter(Boolean);
    if (countryCodes.some((code) => !/^[A-Za-z]{2}$/.test(code))) {
      setMessage("Country of origin must use two-letter ISO country codes, for example JP, KR, IN.");
      return;
    }
    if (languageCodes.some((code) => !/^[A-Za-z]{2,3}$/.test(code))) {
      setMessage("Spoken languages must use two- or three-letter ISO language codes, for example ja, ko, en.");
      return;
    }

    if (form.originalLanguage.trim() && !/^[A-Za-z]{2,3}$/.test(form.originalLanguage.trim())) {
      setMessage("Original language must use a two- or three-letter ISO language code, for example ja or ko.");
      return;
    }

    setSaving(true);
    setMessage("");

    const payload = {
      title,
      slug: editingId
        ? contents.find((item) => item.id === editingId)?.slug ||
          makeSlug(form.title)
        : makeSlug(form.title),
      content_type: form.type,
      category: form.category,
      release_year: year,
      genre: form.genre || null,
      rating,
      poster_url: form.poster || null,
      backdrop_url: form.backdrop || null,
      story: form.story || null,
      trailer_url: form.trailer || null,
      director: form.director || null,
      cast_members: Array.from(new Set([
        ...form.cast.split(",").map((person) => person.trim()).filter(Boolean),
        ...castCredits.map((person) => person.name.trim()).filter(Boolean),
      ])),
      runtime: form.runtime || null,
      language: form.language || "English",
      original_title: form.originalTitle.trim() || null,
      original_language: form.originalLanguage.trim() || null,
      origin_country_codes: form.originCountries.split(",").map((code) => code.trim().toUpperCase()).filter(Boolean),
      spoken_languages: form.spokenLanguages.split(",").map((code) => code.trim().toLowerCase()).filter(Boolean),
      metadata_source: form.metadataSource.trim() || null,
      external_id: form.externalId.trim() || null,
      metadata_source_url: form.metadataSourceUrl.trim() || null,
      metadata_license: form.metadataLicense.trim() || null,
      metadata_attribution: form.metadataAttribution.trim() || null,
      metadata_retrieved_at: form.metadataSource.trim() || form.metadataSourceUrl.trim() ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    };

    const result = editingId
      ? await supabase
          .from("contents")
          .update(payload)
          .eq("id", editingId)
          .select("id")
          .single()
      : await supabase
          .from("contents")
          .insert({
            ...payload,
            status: "pending",
          })
          .select("id")
          .single();

    if (result.error) {
      setMessage("Error: " + result.error.message);
    } else {
      const contentId = result.data.id;
      const castErrors: string[] = [];
      const linkedPersonIds: string[] = [];
      if (!castCreditsReady && editingId) {
        castErrors.push("Existing actor credits could not be loaded; existing links were left unchanged.");
      }
      if (castCreditsReady) {
      for (let index = 0; index < castCredits.length; index += 1) {
        const credit = castCredits[index];
        const { data: existingPerson, error: personLookupError } = await supabase
          .from("people")
          .select("id")
          .eq("wikidata_id", credit.wikidataId)
          .maybeSingle();
        if (personLookupError) {
          castErrors.push(personLookupError.message);
          continue;
        }
        let personId = existingPerson?.id;
        if (!personId) {
          const slugBase = credit.name.toLowerCase().normalize("NFKD")
            .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70) || "person";
          const { data: insertedPerson, error: insertPersonError } = await supabase
            .from("people")
            .insert({
              wikidata_id: credit.wikidataId,
              slug: `${slugBase}-${credit.wikidataId.toLowerCase()}`,
              name: credit.name,
              description: credit.description || null,
              birth_date: credit.birthDate,
              metadata_source_url: credit.sourceUrl,
              metadata_license: "CC0",
              metadata_attribution: "Wikidata contributors (CC0)",
              profile_image_url: credit.profileImageUrl,
              profile_image_source_url: credit.profileImageSourceUrl,
              profile_image_license: credit.profileImageLicense,
              profile_image_attribution: credit.profileImageAttribution,
              profile_image_review_status: "pending",
              status: "pending",
            })
            .select("id")
            .single();
          if (insertPersonError || !insertedPerson) {
            castErrors.push(insertPersonError?.message || `Could not create profile for ${credit.name}`);
            continue;
          }
          personId = insertedPerson.id;
        }
        linkedPersonIds.push(personId);
        const { error: creditError } = await supabase.from("content_cast").upsert({
          content_id: contentId,
          person_id: personId,
          character_name: credit.characterName.trim() || null,
          credit_order: index,
          role_type: "actor",
        }, { onConflict: "content_id,person_id,role_type" });
        if (creditError) castErrors.push(creditError.message);
      }
      if (linkedPersonIds.length === castCredits.length) {
        let removeCredits = supabase.from("content_cast").delete().eq("content_id", contentId).eq("role_type", "actor");
        if (linkedPersonIds.length) {
          removeCredits = removeCredits.not("person_id", "in", `(${linkedPersonIds.join(",")})`);
        }
        const { error: removeError } = await removeCredits;
        if (removeError) castErrors.push(removeError.message);
      }
      }
      const artworkCandidates = [
        form.poster.trim() ? { asset_type: "poster", asset_url: form.poster.trim() } : null,
        form.backdrop.trim() ? { asset_type: "backdrop", asset_url: form.backdrop.trim() } : null,
      ].filter((asset): asset is { asset_type: string; asset_url: string } => !!asset);
      const artworkErrors: string[] = [];
      for (const asset of artworkCandidates) {
        const { data: existingAsset, error: lookupError } = await supabase
          .from("content_assets")
          .select("id, review_status")
          .eq("content_id", contentId)
          .eq("asset_type", asset.asset_type)
          .eq("asset_url", asset.asset_url)
          .limit(1)
          .maybeSingle();
        if (lookupError) {
          artworkErrors.push(lookupError.message);
          continue;
        }
        if (existingAsset) {
          const { error: primaryError } = await supabase
            .from("content_assets")
            .update({ is_primary: true, updated_at: new Date().toISOString() })
            .eq("id", existingAsset.id);
          if (primaryError) artworkErrors.push(primaryError.message);
          continue;
        }

        const { error: clearPrimaryError } = await supabase
          .from("content_assets")
          .update({ is_primary: false, updated_at: new Date().toISOString() })
          .eq("content_id", contentId)
          .eq("asset_type", asset.asset_type)
          .eq("is_primary", true);
        if (clearPrimaryError) artworkErrors.push(clearPrimaryError.message);

        const { error: insertAssetError } = await supabase.from("content_assets").insert({
          content_id: contentId,
          ...asset,
          source_provider: "Admin supplied URL",
          review_status: "pending",
          is_primary: true,
        });
        if (insertAssetError) artworkErrors.push(insertAssetError.message);
      }

      setMessage(
        (editingId
          ? "Content updated successfully!"
          : "Content saved! Waiting for approval.") +
          (artworkCandidates.length
            ? artworkErrors.length
              ? " Artwork review queue could not be updated; check Artwork Review."
              : " Artwork added to the license review queue and will appear publicly only after approval."
            : "")
      );

      setForm(emptyForm);
      setCastCredits([]);
      setCastCreditsReady(true);
      setEditingId(null);
      setActiveTab("Movies");
      await loadContents();
    }

    setSaving(false);
  }

  async function editContent(item: Content) {
    setCastCreditsReady(false);
    setCastCredits([]);
    setForm({
      title: item.title || "",
      type: item.content_type || "Movie",
      category: item.category || "Movies",
      year: item.release_year?.toString() || "",
      genre: item.genre || "",
      rating: item.rating?.toString() || "",
      poster: item.poster_url || "",
      backdrop: item.backdrop_url || "",
      story: item.story || "",
      trailer: item.trailer_url || "",
      director: item.director || "",
      cast: item.cast_members?.join(", ") || "",
      runtime: item.runtime || "",
      language: item.language || "English",
      originalTitle: item.original_title || "",
      originalLanguage: item.original_language || "",
      originCountries: item.origin_country_codes?.join(", ") || "",
      spokenLanguages: item.spoken_languages?.join(", ") || "",
      metadataSource: item.metadata_source || "",
      externalId: item.external_id || "",
      metadataSourceUrl: item.metadata_source_url || "",
      metadataLicense: item.metadata_license || "",
      metadataAttribution: item.metadata_attribution || "",
    });

    const { data: existingCredits, error: existingCreditsError } = await supabase
      .from("content_cast")
      .select("character_name, credit_order, person:people!inner(id, wikidata_id, name, description, birth_date, metadata_source_url, profile_image_url, profile_image_source_url, profile_image_license, profile_image_attribution)")
      .eq("content_id", item.id)
      .eq("role_type", "actor")
      .order("credit_order", { ascending: true });
    if (existingCreditsError) {
      setMessage("Could not load existing actor credits. Existing links will be preserved when you save.");
    } else {
    setCastCreditsReady(true);
    setCastCredits((existingCredits || []).flatMap((row: any) => {
      const person = Array.isArray(row.person) ? row.person[0] : row.person;
      if (!person) return [];
      return [{
        wikidataId: person.wikidata_id,
        name: person.name,
        description: person.description || "",
        birthDate: person.birth_date || null,
        sourceUrl: person.metadata_source_url,
        profileImageUrl: person.profile_image_url || null,
        profileImageSourceUrl: person.profile_image_source_url || null,
        profileImageLicense: person.profile_image_license || null,
        profileImageAttribution: person.profile_image_attribution || null,
        characterName: row.character_name || "",
      }];
    }));
    }
    setEditingId(item.id);
    setActiveTab("Add Content");
    if (!existingCreditsError) setMessage("");
  }

  async function changeStatus(id: string, status: string) {
    const { error } = await supabase
      .from("contents")
      .update({
        status,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);

    if (error) {
      setMessage(error.message);
    } else {
      setMessage("Content status updated.");
      await loadContents();
    }
  }

  async function deleteContent(id: string) {
    if (!window.confirm("Are you sure you want to delete this content?")) {
      return;
    }

    const { error } = await supabase
      .from("contents")
      .delete()
      .eq("id", id);

    if (error) {
      setMessage(error.message);
    } else {
      setMessage("Content deleted successfully.");
      await loadContents();
    }
  }

  const pending = contents.filter((item) => item.status === "pending");
  const published = contents.filter((item) => item.status === "published");
  const movies = contents.filter((item) => item.content_type === "Movie");
  const series = contents.filter((item) => item.content_type === "Series");

  const visibleContents = contents.filter((item) => {
    const matchesSearch = item.title
      .toLowerCase()
      .includes(search.toLowerCase());

    if (activeTab === "Movies") {
      return matchesSearch && item.content_type === "Movie";
    }

    if (activeTab === "Series") {
      return matchesSearch && item.content_type === "Series";
    }

    if (activeTab === "Pending Approval") {
      return matchesSearch && item.status === "pending";
    }

    return matchesSearch;
  });

  
const menu = [
  "Dashboard",
  "Add Content",
  "Movies",
  "Series",
  "Series Manager",
  "Discovery Review",
  "Artwork Review",
  "People & Cast",
  "Pending Approval",
];
  

  return (
    <main className="min-h-screen bg-[#080b14] text-white">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-5 py-5">
        <h1 className="text-xl font-black tracking-widest text-red-500">
          CINEMORA <span className="text-white">ADMIN</span>
        </h1>

        <a
          href="/"
          className="rounded-lg bg-white/10 px-4 py-2 hover:bg-red-600"
        >
          View Website
        </a>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 p-5 md:grid-cols-[220px_1fr]">
        <aside className="h-fit rounded-2xl border border-white/10 bg-white/5 p-4">
          <h2 className="mb-5 text-xs font-bold uppercase tracking-widest text-gray-500">
            Management
          </h2>

          <nav className="space-y-2">
            {menu.map((item) => (
              <button
                key={item}
                onClick={() => {
                  setActiveTab(item);
                  setMessage("");
                  if (item === "Add Content") {
                    setForm(emptyForm);
                    setCastCredits([]);
                    setCastCreditsReady(true);
                    setEditingId(null);
                  }
                }}
                className={`w-full rounded-lg px-4 py-3 text-left text-sm transition ${
                  activeTab === item
                    ? "bg-red-600 font-bold"
                    : "text-gray-300 hover:bg-white/10"
                }`}
              >
                {item}
              </button>
            ))}
          </nav>
        </aside>

        <section className="min-w-0">
          <p className="mb-2 text-sm font-semibold text-red-400">
            CINEMORA CONTROL CENTER
          </p>

          <h2 className="mb-6 text-3xl font-black">
            {activeTab}
          </h2>

          {message && (
            <div className="mb-5 rounded-lg border border-white/10 bg-white/10 p-4 text-sm">
              {message}
            </div>
          )}
          
{activeTab === "Series Manager" && (
  <SeriesManager
    series={series.map((item) => ({
      id: item.id,
      title: item.title,
    }))}
  />
)}

          {activeTab === "Discovery Review" && <DiscoveryManager />}
          {activeTab === "Artwork Review" && <ArtworkManager />}
          {activeTab === "People & Cast" && <PeopleManager />}
          

          {activeTab === "Dashboard" && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                ["Total Content", contents.length],
                ["Movies", movies.length],
                ["Series", series.length],
                ["Pending Approval", pending.length],
                ["Published", published.length],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-2xl border border-white/10 bg-white/5 p-6"
                >
                  <p className="text-gray-400">{label}</p>
                  <p className="mt-3 text-3xl font-black">{value}</p>
                </div>
              ))}

              <button
                onClick={() => {
                  setForm(emptyForm);
                  setCastCredits([]);
                  setCastCreditsReady(true);
                  setEditingId(null);
                  setActiveTab("Add Content");
                }}
                className="rounded-2xl bg-red-600 p-6 text-left font-bold transition hover:bg-red-700"
              >
                + Add New Content
              </button>
            </div>
          )}

          {activeTab === "Add Content" && (
            <form
              onSubmit={saveContent}
              className="space-y-5 rounded-2xl border border-white/10 bg-white/5 p-5 sm:p-7"
            >
              <h3 className="text-xl font-bold">
                {editingId ? "Edit Content" : "Add New Content"}
              </h3>

              <MetadataLookup onImport={applyWikidataDraft} />

              <div>
                <label className="mb-2 block text-sm text-gray-300">
                  Content Title *
                </label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => updateField("title", e.target.value)}
                  placeholder="Enter title"
                  className="w-full rounded-lg border border-white/10 bg-black/30 p-3 outline-none focus:border-red-500"
                />
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm text-gray-300">
                    Type
                  </label>
                  <select
                    value={form.type}
                    onChange={(e) => updateField("type", e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#101522] p-3"
                  >
                    <option value="Movie">Movie</option>
                    <option value="Series">Series</option>
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm text-gray-300">
                    Category
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => updateField("category", e.target.value)}
                    className="w-full rounded-lg border border-white/10 bg-[#101522] p-3"
                  >
                    {categories.map((category) => (
                      <option key={category}>{category}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm text-gray-300">
                    Release Year
                  </label>
                  <input
                    type="number"
                    min="1888"
                    max="2100"
                    value={form.year}
                    onChange={(e) => updateField("year", e.target.value)}
                    placeholder="2026"
                    className="w-full rounded-lg border border-white/10 bg-black/30 p-3"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm text-gray-300">
                    Genre
                  </label>
                  <input
                    value={form.genre}
                    onChange={(e) => updateField("genre", e.target.value)}
                    placeholder="Action, Adventure"
                    className="w-full rounded-lg border border-white/10 bg-black/30 p-3"
                  />
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm text-gray-300">
                    Rating (out of 10)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    step="0.1"
                    value={form.rating}
                    onChange={(e) => updateField("rating", e.target.value)}
                    placeholder="8.5"
                    className="w-full rounded-lg border border-white/10 bg-black/30 p-3"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm text-gray-300">
                    Runtime
                  </label>
                  <input
                    value={form.runtime}
                    onChange={(e) => updateField("runtime", e.target.value)}
                    placeholder="2h 15m"
                    className="w-full rounded-lg border border-white/10 bg-black/30 p-3"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm text-gray-300">
                  Poster Image URL
                </label>
                <input
                  type="url"
                  value={form.poster}
                  onChange={(e) => updateField("poster", e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-lg border border-white/10 bg-black/30 p-3"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-gray-300">
                  Backdrop Image URL
                </label>
                <input
                  type="url"
                  value={form.backdrop}
                  onChange={(e) => updateField("backdrop", e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-lg border border-white/10 bg-black/30 p-3"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-gray-300">
                  Director
                </label>
                <input
                  value={form.director}
                  onChange={(e) => updateField("director", e.target.value)}
                  placeholder="Director name"
                  className="w-full rounded-lg border border-white/10 bg-black/30 p-3"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-gray-300">
                  Cast Members (legacy names, comma separated)
                </label>
                <input
                  value={form.cast}
                  onChange={(e) => updateField("cast", e.target.value)}
                  placeholder="Actor 1, Actor 2, Actor 3"
                  className="w-full rounded-lg border border-white/10 bg-black/30 p-3"
                />
              </div>

              <CastCreditManager credits={castCredits} onChange={setCastCredits} />

              <div>
                <label className="mb-2 block text-sm text-gray-300">
                  Language
                </label>
                <input
                  value={form.language}
                  onChange={(e) => updateField("language", e.target.value)}
                  placeholder="English"
                  className="w-full rounded-lg border border-white/10 bg-black/30 p-3"
                />
              </div>

              <div className="rounded-xl border border-white/10 bg-black/20 p-4">
                <h4 className="mb-4 font-bold text-red-300">Original release information</h4>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm text-gray-300">Original title</label>
                    <input value={form.originalTitle} onChange={(e) => updateField("originalTitle", e.target.value)} placeholder="Title in its original language" className="w-full rounded-lg border border-white/10 bg-black/30 p-3" />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm text-gray-300">Original language (ISO 639-1)</label>
                    <input value={form.originalLanguage} onChange={(e) => updateField("originalLanguage", e.target.value)} placeholder="ja, ko, en" className="w-full rounded-lg border border-white/10 bg-black/30 p-3" />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm text-gray-300">Country of origin (ISO 3166-1 alpha-2, comma separated)</label>
                    <input value={form.originCountries} onChange={(e) => updateField("originCountries", e.target.value)} placeholder="JP, KR, IN" className="w-full rounded-lg border border-white/10 bg-black/30 p-3" />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm text-gray-300">Spoken languages (comma separated)</label>
                    <input value={form.spokenLanguages} onChange={(e) => updateField("spokenLanguages", e.target.value)} placeholder="ja, en, ko" className="w-full rounded-lg border border-white/10 bg-black/30 p-3" />
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-black/20 p-4">
                <h4 className="mb-4 font-bold text-red-300">Metadata source & licensing</h4>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm text-gray-300">Provider</label>
                    <input value={form.metadataSource} onChange={(e) => updateField("metadataSource", e.target.value)} placeholder="Wikidata, TVmaze..." className="w-full rounded-lg border border-white/10 bg-black/30 p-3" />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm text-gray-300">Provider record ID</label>
                    <input value={form.externalId} onChange={(e) => updateField("externalId", e.target.value)} placeholder="Q12345 or provider ID" className="w-full rounded-lg border border-white/10 bg-black/30 p-3" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-2 block text-sm text-gray-300">Source record URL</label>
                    <input type="url" value={form.metadataSourceUrl} onChange={(e) => updateField("metadataSourceUrl", e.target.value)} placeholder="https://..." className="w-full rounded-lg border border-white/10 bg-black/30 p-3" />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm text-gray-300">Metadata license</label>
                    <input value={form.metadataLicense} onChange={(e) => updateField("metadataLicense", e.target.value)} placeholder="CC0, CC BY-SA..." className="w-full rounded-lg border border-white/10 bg-black/30 p-3" />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm text-gray-300">Attribution / credit</label>
                    <input value={form.metadataAttribution} onChange={(e) => updateField("metadataAttribution", e.target.value)} placeholder="Required provider credit" className="w-full rounded-lg border border-white/10 bg-black/30 p-3" />
                  </div>
                </div>
                <p className="mt-3 text-xs text-gray-500">Record the provider and license before publishing imported metadata. Artwork licenses are tracked separately per image.</p>
              </div>

              <div>
                <label className="mb-2 block text-sm text-gray-300">
                  Trailer URL
                </label>
                <input
                  type="url"
                  value={form.trailer}
                  onChange={(e) => updateField("trailer", e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full rounded-lg border border-white/10 bg-black/30 p-3"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm text-gray-300">
                  Story / Description
                </label>
                <textarea
                  rows={5}
                  value={form.story}
                  onChange={(e) => updateField("story", e.target.value)}
                  placeholder="Write the story..."
                  className="w-full rounded-lg border border-white/10 bg-black/30 p-3"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-lg bg-red-600 py-3 font-bold transition hover:bg-red-700 disabled:opacity-50"
              >
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Update Content"
                    : "Save Content"}
              </button>
            </form>
          )}

          {["Movies", "Series", "Pending Approval"].includes(activeTab) && (
            <div>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search content..."
                className="mb-5 w-full rounded-lg border border-white/10 bg-white/5 p-3 outline-none focus:border-red-500"
              />

              {loading ? (
                <p className="py-10 text-center text-gray-400">
                  Loading content...
                </p>
              ) : visibleContents.length === 0 ? (
                <p className="py-10 text-center text-gray-400">
                  No content found.
                </p>
              ) : (
                <div className="space-y-4">
                  {visibleContents.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col gap-4 rounded-xl border border-white/10 bg-white/5 p-4 sm:flex-row sm:items-center"
                    >
                      {item.poster_url && (
                        <img
                          src={item.poster_url}
                          alt={item.title}
                          className="h-28 w-20 rounded-lg object-cover"
                        />
                      )}

                      <div className="min-w-0 flex-1">
                        <h3 className="font-bold">{item.title}</h3>
                        <p className="mt-1 text-sm text-gray-400">
                          {item.release_year || "N/A"} · {item.content_type} ·{" "}
                          {item.category || "Uncategorized"}
                        </p>
                        <p className="mt-2 text-xs text-yellow-400">
                          Status: {item.status}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {item.status !== "published" && (
                          <button
                            onClick={() => changeStatus(item.id, "published")}
                            className="rounded-lg bg-green-700 px-3 py-2 text-sm font-semibold hover:bg-green-600"
                          >
                            Publish
                          </button>
                        )}

                        {item.status === "published" && (
                          <button
                            onClick={() => changeStatus(item.id, "pending")}
                            className="rounded-lg bg-yellow-700 px-3 py-2 text-sm font-semibold hover:bg-yellow-600"
                          >
                            Unpublish
                          </button>
                        )}

                        <button
                          onClick={() => editContent(item)}
                          className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold hover:bg-blue-600"
                        >
                          Edit
                        </button>

                        <button
                          onClick={() => deleteContent(item.id)}
                          className="rounded-lg bg-red-700 px-3 py-2 text-sm font-semibold hover:bg-red-600"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </section>
      </div>
    </main>
  );
}
