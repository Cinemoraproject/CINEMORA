
"use client";

import { useEffect, useState } from "react";
import { createClient } from "./lib/supabase/client";

type Season = {
  id: string;
  season_number: number;
  title: string | null;
  release_year: number | null;
};

type Episode = {
  id: string;
  season_id: string;
  episode_number: number;
  title: string;
  description: string | null;
  thumbnail_url: string | null;
  trailer_url: string | null;
  runtime: string | null;
  release_date: string | null;
};

type CastProfile = {
  id: string;
  name: string;
  slug: string;
  characterName: string | null;
  roleType: string;
  portraitUrl: string;
};

type Category =
  | "Movies"
  | "Series"
  | "Anime"
  | "Drama"
  | "TV Shows"
  | "Documentary";

type Movie = {
  id: string;
  title: string;
  year: number | null;
  type: "Movie" | "Series";
  category: Category;
  genre: string;
  rating: string;
  image: string;
  backdrop: string;
  story: string;
  trailerUrl: string;
  director: string;
  cast: string[];
  runtime?: string;
  language: string;
  originalTitle: string;
  originalLanguage: string;
  originCountries: string[];
  spokenLanguages: string[];
  metadataSource: string;
  metadataSourceUrl: string;
  metadataLicense: string;
  metadataAttribution: string;
  posterAttribution: string;
  posterSourceUrl: string;
  posterLicense: string;
  backdropAttribution: string;
  backdropSourceUrl: string;
  backdropLicense: string;
  seasons?: Season[];
};

const categories: Category[] = [
  "Movies",
  "Series",
  "Anime",
  "Drama",
  "TV Shows",
  "Documentary",
];

const categoryLabels: Record<Category, { en: string; bn: string }> = {
  Movies: { en: "Movies", bn: "মুভি" },
  Series: { en: "Series", bn: "সিরিজ" },
  Anime: { en: "Anime", bn: "অ্যানিমে" },
  Drama: { en: "Drama", bn: "ড্রামা" },
  "TV Shows": { en: "TV Shows", bn: "টিভি শো" },
  Documentary: { en: "Documentary", bn: "ডকুমেন্টারি" },
};

export default function Home() {
  const [movies, setMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [language, setLanguage] = useState<"EN" | "বাংলা">("EN");
  const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null);
  const [activeCategory, setActiveCategory] = useState<Category | "All">("All");
  const [selectedCountry, setSelectedCountry] = useState("");
  const [selectedLanguage, setSelectedLanguage] = useState("");

  const [episodes, setEpisodes] = useState<Record<string, Episode[]>>({});
  const [selectedSeason, setSelectedSeason] = useState<string | null>(null);
  const [loadingSeasons, setLoadingSeasons] = useState(false);
  const [loadingEpisodes, setLoadingEpisodes] = useState(false);
  const [castProfiles, setCastProfiles] = useState<CastProfile[]>([]);
  const [loadingCastProfiles, setLoadingCastProfiles] = useState(false);

  const bn = language === "বাংলা";

  useEffect(() => {
    const fetchMovies = async () => {
      const supabase = createClient();

      const { data, error } = await supabase
        .from("contents")
        .select("*")
        .eq("status", "published")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Supabase error:", error);
        setLoading(false);
        return;
      }

      if (data) {
        const contentIds = data.map((item) => item.id);
        const { data: approvedAssets, error: assetError } = contentIds.length
          ? await supabase
              .from("content_assets")
              .select("content_id, asset_type, asset_url, attribution_text, source_page_url, license_code, is_primary")
              .in("content_id", contentIds)
              .eq("review_status", "approved")
          : { data: [], error: null };
        if (assetError) console.error("Artwork license lookup error:", assetError);
        const assets = approvedAssets || [];

        const formattedMovies: Movie[] = data.map((item) => {
          const posterAssets = assets.filter((asset) => asset.content_id === item.id && asset.asset_type === "poster");
          const backdropAssets = assets.filter((asset) => asset.content_id === item.id && asset.asset_type === "backdrop");
          const posterAsset = posterAssets.find((asset) => asset.is_primary);
          const backdropAsset = backdropAssets.find((asset) => asset.is_primary);
          return ({
          id: item.id,
          title: item.title || "Untitled",
          year: item.release_year ?? null,
          type: item.content_type === "Series" ? "Series" : "Movie",
          category: categories.includes(item.category as Category)
            ? (item.category as Category)
            : "Movies",
          genre: item.genre || "Unknown",
          rating: String(item.rating ?? "N/A"),
          image: posterAsset?.asset_url || "",
          backdrop: backdropAsset?.asset_url || posterAsset?.asset_url || "",
          story: item.story || "",
          trailerUrl: item.trailer_url || "",
          director: item.director || "Unknown",
          cast: item.cast_members || [],
          runtime: item.runtime || undefined,
          language: item.language || "English",
          originalTitle: item.original_title || "",
          originalLanguage: item.original_language || "",
          originCountries: item.origin_country_codes || [],
          spokenLanguages: item.spoken_languages || [],
          metadataSource: item.metadata_source || "",
          metadataSourceUrl: item.metadata_source_url || "",
          metadataLicense: item.metadata_license || "",
          metadataAttribution: item.metadata_attribution || "",
          posterAttribution: posterAsset?.attribution_text || "",
          posterSourceUrl: posterAsset?.source_page_url || "",
          posterLicense: posterAsset?.license_code || "",
          backdropAttribution: backdropAsset?.attribution_text || "",
          backdropSourceUrl: backdropAsset?.source_page_url || "",
          backdropLicense: backdropAsset?.license_code || "",
          seasons: [],
        });
        });

        setMovies(formattedMovies);
      }

      setLoading(false);
    };

    fetchMovies();
  }, []);

  useEffect(() => {
    if (!selectedMovie || selectedMovie.type !== "Series") return;

    let cancelled = false;

    const fetchSeasons = async () => {
      setLoadingSeasons(true);
      setSelectedSeason(null);

      const supabase = createClient();

      const { data, error } = await supabase
        .from("series_seasons")
        .select("id, season_number, title, release_year")
        .eq("content_id", selectedMovie.id)
        .eq("status", "published")
        .order("season_number");

      if (cancelled) return;

      if (error) {
        console.error("Season error:", error);
      } else {
        setSelectedMovie((current) =>
          current?.id === selectedMovie.id
            ? { ...current, seasons: data || [] }
            : current
        );
      }

      setLoadingSeasons(false);
    };

    fetchSeasons();

    return () => {
      cancelled = true;
    };
  }, [selectedMovie?.id]);

  useEffect(() => {
    if (!selectedSeason) return;

    let cancelled = false;

    const fetchEpisodes = async () => {
      setLoadingEpisodes(true);

      const supabase = createClient();

      const { data, error } = await supabase
        .from("series_episodes")
        .select("*")
        .eq("season_id", selectedSeason)
        .eq("status", "published")
        .order("episode_number");

      if (cancelled) return;

      if (error) {
        console.error("Episode error:", error);
      } else {
        setEpisodes((current) => ({
          ...current,
          [selectedSeason]: data || [],
        }));
      }

      setLoadingEpisodes(false);
    };

    fetchEpisodes();

    return () => {
      cancelled = true;
    };
  }, [selectedSeason]);

  useEffect(() => {
    if (!selectedMovie) {
      setCastProfiles([]);
      return;
    }
    let cancelled = false;
    const fetchCastProfiles = async () => {
      setLoadingCastProfiles(true);
      const supabase = createClient();
      const { data, error } = await supabase
        .from("content_cast")
        .select("id, character_name, role_type, credit_order, people!inner(id, name, slug, status, person_assets(asset_url, review_status, is_primary))")
        .eq("content_id", selectedMovie.id)
        .eq("people.status", "published")
        .order("credit_order");
      if (cancelled) return;
      if (error) {
        console.error("Cast profile lookup error:", error);
        setCastProfiles([]);
      } else {
        const profiles = (data || []).flatMap((credit: any) => {
          const person = Array.isArray(credit.people) ? credit.people[0] : credit.people;
          if (!person) return [];
          const assets = person.person_assets || [];
          const portrait = assets.find((asset: any) => asset.review_status === "approved" && asset.is_primary)
            || assets.find((asset: any) => asset.review_status === "approved");
          return [{
            id: person.id,
            name: person.name,
            slug: person.slug,
            characterName: credit.character_name || null,
            roleType: credit.role_type || "actor",
            portraitUrl: portrait?.asset_url || "",
          }];
        });
        setCastProfiles(profiles);
      }
      setLoadingCastProfiles(false);
    };
    void fetchCastProfiles();
    return () => { cancelled = true; };
  }, [selectedMovie?.id]);

  const availableCountries = Array.from(new Set(movies.flatMap((movie) => movie.originCountries))).sort();
  const availableLanguages = Array.from(new Set(movies.flatMap((movie) => [movie.originalLanguage, ...movie.spokenLanguages].filter(Boolean)))).sort();
  const normalizedSearch = search.trim().toLocaleLowerCase();

  const filtered = movies.filter((movie) => {
    const searchableText = [
      movie.title,
      movie.originalTitle,
      movie.originalLanguage,
      ...movie.originCountries,
      ...movie.spokenLanguages,
      movie.story,
      movie.genre,
      movie.director,
      movie.language,
      ...movie.cast,
    ]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase();

    const matchesSearch =
      !normalizedSearch || searchableText.includes(normalizedSearch);

    const matchesCategory =
      activeCategory === "All" || movie.category === activeCategory;
    const matchesCountry = !selectedCountry || movie.originCountries.includes(selectedCountry);
    const matchesLanguage = !selectedLanguage || movie.originalLanguage === selectedLanguage || movie.spokenLanguages.includes(selectedLanguage);

    return matchesSearch && matchesCategory && matchesCountry && matchesLanguage;
  });

  const closeDetails = () => {
    setSelectedMovie(null);
    setSelectedSeason(null);
  };

  return (
    <main className="min-h-screen bg-[#080b14] text-white">
      <nav className="flex items-center justify-between border-b border-white/10 px-6 py-5">
        <h1 className="text-2xl font-black tracking-widest text-red-500">
          CINEMORA
        </h1>

        <a href="/people" className="mr-3 rounded-full border border-white/15 px-4 py-2 text-sm text-gray-300 transition hover:border-red-500 hover:text-white">
          {bn ? "অভিনয়শিল্পী" : "People"}
        </a>

        <button
          onClick={() => setLanguage(bn ? "EN" : "বাংলা")}
          className="rounded-full border border-white/30 px-4 py-2 transition hover:border-red-500"
        >
          {language}
        </button>
      </nav>

      <section className="relative flex min-h-[500px] items-center overflow-hidden px-6 py-20 md:min-h-[600px]">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_72%_42%,rgba(220,38,38,0.24),transparent_38%),radial-gradient(ellipse_at_25%_60%,rgba(30,64,175,0.18),transparent_42%),linear-gradient(115deg,#080b14_5%,#111827_55%,#080b14_100%)]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-30 [background-image:linear-gradient(rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.035)_1px,transparent_1px)] [background-size:72px_72px]"
        />

        <div className="absolute inset-0 bg-gradient-to-r from-[#080b14] via-[#080b14]/80 to-transparent" />
        <div className="absolute inset-0 bg-black/20" />

        <div className="relative z-10 max-w-3xl">
          <p className="mb-5 font-bold tracking-[0.3em] text-red-400">
            CINEMORA ORIGINAL COLLECTION
          </p>

          <h2 className="mb-5 text-4xl font-black md:text-6xl">
            {bn ? "তোমার সিনেমার নতুন জগৎ" : "Discover Your Next Story"}
          </h2>

          <p className="mb-8 text-lg text-gray-300">
            {bn
              ? "বিশ্বের সেরা মুভি ও সিরিজ খুঁজে নাও এক জায়গায়।"
              : "Explore the world of movies and series, all in one place."}
          </p>

          <button
            onClick={() =>
              document.getElementById("movies")?.scrollIntoView({
                behavior: "smooth",
              })
            }
            className="rounded-full bg-red-600 px-8 py-3 font-bold transition hover:bg-red-700"
          >
            {bn ? "এখনই ঘুরে দেখো" : "Explore Now"}
          </button>
        </div>
      </section>

      <section className="px-6 py-12 text-center">
        <h2 className="mb-4 text-3xl font-bold">
          {bn ? "তোমার পছন্দের কনটেন্ট খুঁজুন" : "Find Your Favorite"}
        </h2>

        <p className="mb-7 text-gray-400">
          {bn
            ? "নাম লিখে সার্চ করো অথবা ক্যাটাগরি বেছে নাও।"
            : "Search by title or choose a category."}
        </p>

        <input
          type="search"
          aria-label={bn ? "কনটেন্ট খুঁজুন" : "Search CINEMORA content"}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={bn ? "নাম, অভিনেতা, ভাষা বা গল্প খুঁজুন..." : "Search titles, cast, language or story..."}
          className="w-full max-w-xl rounded-full border border-white/20 bg-white/10 px-6 py-4 outline-none focus:border-red-500"
        />
      </section>

      <section id="movies" className="mx-auto max-w-7xl px-6 pb-5">
        <div className="mb-8 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => setActiveCategory("All")}
            className={`rounded-full border px-5 py-2.5 text-sm font-semibold transition ${
              activeCategory === "All"
                ? "border-red-500 bg-red-600 text-white"
                : "border-white/15 bg-white/5 text-gray-300 hover:border-red-500"
            }`}
          >
            {bn ? "সবকিছু" : "All"}
          </button>

          {categories.map((category) => (
            <button
              type="button"
              key={category}
              onClick={() => setActiveCategory(category)}
              className={`rounded-full border px-5 py-2.5 text-sm font-semibold transition ${
                activeCategory === category
                  ? "border-red-500 bg-red-600 text-white"
                  : "border-white/15 bg-white/5 text-gray-300 hover:border-red-500"
              }`}
            >
              {bn
                ? categoryLabels[category].bn
                : categoryLabels[category].en}
            </button>
          ))}
        </div>

        <div className="mb-8 flex flex-wrap items-center justify-center gap-3">
          <label className="text-sm text-gray-300">
            <span className="sr-only">{bn ? "দেশ দিয়ে ফিল্টার" : "Filter by country"}</span>
            <select
              value={selectedCountry}
              onChange={(event) => setSelectedCountry(event.target.value)}
              disabled={availableCountries.length === 0}
              className="rounded-full border border-white/15 bg-[#101522] px-4 py-2.5 outline-none focus:border-red-500 disabled:opacity-50"
            >
              <option value="">{bn ? "সব দেশ" : "All countries"}</option>
              {availableCountries.map((country) => <option key={country} value={country}>{country}</option>)}
            </select>
          </label>
          <label className="text-sm text-gray-300">
            <span className="sr-only">{bn ? "ভাষা দিয়ে ফিল্টার" : "Filter by language"}</span>
            <select
              value={selectedLanguage}
              onChange={(event) => setSelectedLanguage(event.target.value)}
              disabled={availableLanguages.length === 0}
              className="rounded-full border border-white/15 bg-[#101522] px-4 py-2.5 outline-none focus:border-red-500 disabled:opacity-50"
            >
              <option value="">{bn ? "সব ভাষা" : "All languages"}</option>
              {availableLanguages.map((itemLanguage) => <option key={itemLanguage} value={itemLanguage}>{itemLanguage}</option>)}
            </select>
          </label>
          {(selectedCountry || selectedLanguage) && (
            <button
              type="button"
              onClick={() => { setSelectedCountry(""); setSelectedLanguage(""); }}
              className="rounded-full border border-white/15 px-4 py-2.5 text-sm text-gray-300 hover:border-red-500"
            >
              {bn ? "ফিল্টার মুছুন" : "Clear filters"}
            </button>
          )}
        </div>

        <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-bold">
            {activeCategory === "All"
              ? bn
                ? "জনপ্রিয় মুভি ও সিরিজ"
                : "Popular Movies & Series"
              : bn
                ? categoryLabels[activeCategory].bn
                : categoryLabels[activeCategory].en}
          </h2>

          <p className="text-sm text-gray-400">
            {filtered.length} {bn ? "টি পাওয়া গেছে" : "titles"}
          </p>
        </div>

        {loading ? (
          <p className="py-10 text-center text-gray-400">
            {bn ? "লোড হচ্ছে..." : "Loading content..."}
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-5 md:grid-cols-3 lg:grid-cols-4">
              {filtered.map((movie) => (
                <button
                  type="button"
                  key={movie.id}
                  onClick={() => setSelectedMovie(movie)}
                  className="rounded-xl border border-white/10 bg-white/5 p-3 text-left transition hover:border-red-500"
                >
                  <div className="mb-4 aspect-[2/3] overflow-hidden rounded-lg bg-gradient-to-br from-slate-800 to-slate-950">
                    {movie.image ? (
                      <img
                        src={movie.image}
                        alt={`${movie.title} poster`}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover transition duration-300 hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center p-4 text-center text-sm font-semibold text-slate-500">
                        {movie.title}
                      </div>
                    )}
                  </div>

                  <h3 className="text-lg font-bold">{movie.title}</h3>

                  {movie.posterAttribution && (
                    <p className="mt-1 line-clamp-2 text-[10px] leading-4 text-gray-500">
                      {movie.posterAttribution}{movie.posterLicense ? ` · ${movie.posterLicense}` : ""}
                    </p>
                  )}

                  <p className="mt-2 text-sm text-gray-400">
                    {movie.year ? `${movie.year} · ` : ""}{movie.type} · {movie.genre}
                  </p>

                  <p className="mt-2 text-sm text-yellow-400">
                    ★ {movie.rating}
                  </p>
                </button>
              ))}
            </div>

            {filtered.length === 0 && (
              <div className="py-14 text-center">
                <p className="text-lg font-semibold text-gray-300">
                  {search
                    ? bn
                      ? "কিছু পাওয়া যায়নি।"
                      : "No results found."
                    : bn
                      ? "এই ক্যাটাগরিতে এখনো কোনো কনটেন্ট যোগ করা হয়নি।"
                      : "No titles in this category yet."}
                </p>

                <p className="mt-2 text-sm text-gray-500">
                  {bn
                    ? "পরে এই বিভাগে নতুন কনটেন্ট যোগ করা যাবে।"
                    : "New content can be added to this section later."}
                </p>
              </div>
            )}
          </>
        )}
      </section>

      {selectedMovie && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={closeDetails}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={`${selectedMovie.title} details`}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-white/10 bg-[#101522] shadow-2xl"
          >
            <div className="relative h-56 bg-slate-900 sm:h-80">
              {selectedMovie.backdrop && (
                <img
                  src={selectedMovie.backdrop}
                  alt={selectedMovie.title}
                  className="h-full w-full object-cover"
                />
              )}

              <div className="absolute inset-0 bg-gradient-to-t from-[#101522] via-black/20 to-transparent" />

              <button
                onClick={closeDetails}
                aria-label="Close details"
                className="absolute right-4 top-4 rounded-full bg-black/70 px-4 py-2 text-white hover:bg-red-600"
              >
                ✕
              </button>
            </div>

            <div className="relative -mt-16 px-6 pb-8 sm:px-8">
              <div className="flex flex-col gap-5 sm:flex-row">
                {selectedMovie.image && (
                  <img
                    src={selectedMovie.image}
                    alt={selectedMovie.title}
                    className="w-28 self-start rounded-lg shadow-xl sm:w-36"
                  />
                )}

                <div className="pt-2">
                  <h2 className="text-2xl font-black sm:text-3xl">
                    {selectedMovie.title}
                  </h2>
                  {selectedMovie.originalTitle && selectedMovie.originalTitle !== selectedMovie.title && (
                    <p className="mt-2 text-sm text-gray-400">{selectedMovie.originalTitle}</p>
                  )}

                  <p className="mt-3 text-sm text-gray-300">
                    {selectedMovie.year ? `${selectedMovie.year} · ` : ""}{selectedMovie.type} ·{" "}
                    {selectedMovie.genre}
                  </p>

                  <p className="mt-2 font-bold text-yellow-400">
                    ★ {selectedMovie.rating} / 10
                  </p>
                </div>
              </div>

              <div className="mt-7 grid grid-cols-1 gap-4 rounded-xl border border-white/10 bg-white/5 p-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs uppercase tracking-wider text-gray-500">
                    {bn ? "পরিচালক" : "Director"}
                  </p>
                  <p className="mt-1 font-semibold">
                    {selectedMovie.director}
                  </p>
                </div>

                <div>
                  <p className="text-xs uppercase tracking-wider text-gray-500">
                    {bn ? "ভাষা" : "Language"}
                  </p>
                  <p className="mt-1 font-semibold">
                    {selectedMovie.language}
                  </p>
                </div>
                {selectedMovie.originalLanguage && (
                  <div>
                    <p className="text-xs uppercase tracking-wider text-gray-500">
                      {bn ? "মূল ভাষা" : "Original Language"}
                    </p>
                    <p className="mt-1 font-semibold">{selectedMovie.originalLanguage}</p>
                  </div>
                )}
                {selectedMovie.spokenLanguages.length > 0 && (
                  <div className="sm:col-span-2">
                    <p className="text-xs uppercase tracking-wider text-gray-500">
                      {bn ? "যেসব ভাষায় কথা বলা হয়" : "Languages Spoken"}
                    </p>
                    <p className="mt-1 font-semibold">{selectedMovie.spokenLanguages.join(", ")}</p>
                  </div>
                )}
                {selectedMovie.originCountries.length > 0 && (
                  <div>
                    <p className="text-xs uppercase tracking-wider text-gray-500">
                      {bn ? "উৎপত্তির দেশ" : "Country of Origin"}
                    </p>
                    <p className="mt-1 font-semibold">{selectedMovie.originCountries.join(", ")}</p>
                  </div>
                )}

                {selectedMovie.runtime && (
                  <div>
                    <p className="text-xs uppercase tracking-wider text-gray-500">
                      {bn ? "সময়কাল" : "Runtime"}
                    </p>
                    <p className="mt-1 font-semibold">
                      {selectedMovie.runtime}
                    </p>
                  </div>
                )}

                {selectedMovie.type === "Series" && (
                  <div>
                    <p className="text-xs uppercase tracking-wider text-gray-500">
                      {bn ? "সিজন" : "Seasons"}
                    </p>
                    <p className="mt-1 font-semibold">
                      {loadingSeasons
                        ? "..."
                        : selectedMovie.seasons?.length || 0}
                    </p>
                  </div>
                )}
              </div>

              {(selectedMovie.backdropAttribution || selectedMovie.posterAttribution) && (
                <div className="mt-3 space-y-1 text-xs text-gray-500">
                  {selectedMovie.backdropAttribution && (
                    <p>
                      {bn ? "ব্যাকড্রপ ক্রেডিট" : "Backdrop credit"}: {selectedMovie.backdropAttribution}
                      {selectedMovie.backdropLicense ? ` · ${selectedMovie.backdropLicense}` : ""}
                      {selectedMovie.backdropSourceUrl && <> · <a href={selectedMovie.backdropSourceUrl} target="_blank" rel="noopener noreferrer" className="underline hover:text-red-300">{bn ? "উৎস" : "Source"}</a></>}
                    </p>
                  )}
                  {selectedMovie.posterAttribution && (
                    <p>
                      {bn ? "পোস্টার ক্রেডিট" : "Poster credit"}: {selectedMovie.posterAttribution}
                      {selectedMovie.posterLicense ? ` · ${selectedMovie.posterLicense}` : ""}
                      {selectedMovie.posterSourceUrl && <> · <a href={selectedMovie.posterSourceUrl} target="_blank" rel="noopener noreferrer" className="underline hover:text-red-300">{bn ? "উৎস" : "Source"}</a></>}
                    </p>
                  )}
                </div>
              )}

              {(selectedMovie.cast.length > 0 || castProfiles.length > 0) && (
                <div className="mt-7">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <h3 className="text-xl font-bold">{bn ? "অভিনয়ে" : "Cast"}</h3>
                    <a href="/people" className="text-xs font-semibold text-red-300 hover:text-red-200">{bn ? "সব শিল্পী" : "Explore people"} →</a>
                  </div>
                  {loadingCastProfiles && <p className="mb-3 text-xs text-gray-500">{bn ? "প্রোফাইল লোড হচ্ছে..." : "Loading verified profiles..."}</p>}
                  {castProfiles.length > 0 ? (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                      {castProfiles.map((person) => (
                        <a key={person.id} href={`/people/${person.slug}`} className="flex min-w-0 items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-2 transition hover:border-red-500">
                          {person.portraitUrl ? <img src={person.portraitUrl} alt={person.name} loading="lazy" className="h-14 w-12 shrink-0 rounded-lg object-cover" /> :
                            <span className="grid h-14 w-12 shrink-0 place-items-center rounded-lg bg-slate-800 text-lg font-bold text-slate-400">{person.name.slice(0,1)}</span>}
                          <span className="min-w-0"><span className="block truncate text-sm font-semibold">{person.name}</span>
                            {person.characterName && <span className="block truncate text-xs text-gray-400">{person.characterName}</span>}
                            <span className="mt-1 block text-[10px] text-red-300">{bn ? "প্রোফাইল দেখুন" : "View profile"} ↗</span>
                          </span>
                        </a>
                      ))}
                    </div>
                  ) : null}
                  {selectedMovie.cast.filter((name) => !castProfiles.some((profile) => profile.name.trim().toLocaleLowerCase() === name.trim().toLocaleLowerCase())).length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {selectedMovie.cast.filter((name) => !castProfiles.some((profile) => profile.name.trim().toLocaleLowerCase() === name.trim().toLocaleLowerCase())).map((person, index) => (
                        <span key={`${person}-legacy-${index}`} className="rounded-full border border-white/10 bg-white/5 px-3 py-2 text-sm text-gray-200">{person}</span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {selectedMovie.type === "Series" && (
                <div className="mt-7">
                  <h3 className="mb-3 text-xl font-bold">
                    {bn ? "সিজন ও এপিসোড" : "Seasons & Episodes"}
                  </h3>

                  {loadingSeasons ? (
                    <p className="text-gray-400">
                      {bn ? "সিজন লোড হচ্ছে..." : "Loading seasons..."}
                    </p>
                  ) : !selectedMovie.seasons?.length ? (
                    <p className="text-gray-400">
                      {bn
                        ? "এখনো কোনো প্রকাশিত সিজন নেই।"
                        : "No published seasons yet."}
                    </p>
                  ) : (
                    <>
                      <div className="flex flex-wrap gap-3">
                        {selectedMovie.seasons.map((season) => (
                          <button
                            type="button"
                            key={season.id}
                            onClick={() => setSelectedSeason(season.id)}
                            className={`rounded-lg border px-4 py-3 text-left transition ${
                              selectedSeason === season.id
                                ? "border-red-500 bg-red-600"
                                : "border-white/10 bg-white/5 hover:border-red-500"
                            }`}
                          >
                            <p className="font-semibold">
                              {bn ? "সিজন" : "Season"}{" "}
                              {season.season_number}
                            </p>

                            {season.title && (
                              <p className="mt-1 text-sm text-gray-300">
                                {season.title}
                              </p>
                            )}

                            {season.release_year && (
                              <p className="mt-1 text-xs text-gray-400">
                                {season.release_year}
                              </p>
                            )}
                          </button>
                        ))}
                      </div>

                      {selectedSeason && (
                        <div className="mt-6">
                          <h4 className="mb-4 text-lg font-bold">
                            {bn ? "এপিসোড তালিকা" : "Episode List"}
                          </h4>

                          {loadingEpisodes ? (
                            <p className="text-gray-400">
                              {bn
                                ? "এপিসোড লোড হচ্ছে..."
                                : "Loading episodes..."}
                            </p>
                          ) : (episodes[selectedSeason] || []).length === 0 ? (
                            <p className="text-gray-400">
                              {bn
                                ? "এই সিজনে কোনো প্রকাশিত এপিসোড নেই।"
                                : "No published episodes in this season."}
                            </p>
                          ) : (
                            <div className="space-y-3">
                              {(episodes[selectedSeason] || []).map(
                                (episode) => (
                                  <div
                                    key={episode.id}
                                    className="flex flex-col gap-4 rounded-xl border border-white/10 bg-white/5 p-3 sm:flex-row"
                                  >
                                    {episode.thumbnail_url && (
                                      <img
                                        src={episode.thumbnail_url}
                                        alt={episode.title}
                                        className="h-32 w-full rounded-lg object-cover sm:w-48"
                                      />
                                    )}

                                    <div className="flex-1">
                                      <h5 className="font-bold">
                                        {bn ? "এপিসোড" : "Episode"}{" "}
                                        {episode.episode_number}:{" "}
                                        {episode.title}
                                      </h5>

                                      {episode.description && (
                                        <p className="mt-2 text-sm leading-6 text-gray-300">
                                          {episode.description}
                                        </p>
                                      )}

                                      <div className="mt-3 flex flex-wrap gap-3 text-xs text-gray-400">
                                        {episode.runtime && (
                                          <span>{episode.runtime}</span>
                                        )}

                                        {episode.release_date && (
                                          <span>{episode.release_date}</span>
                                        )}
                                      </div>

                                      {episode.trailer_url && (
                                        <a
                                          href={episode.trailer_url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="mt-4 inline-flex rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
                                        >
                                          {bn ? "এপিসোড ট্রেলার দেখুন" : "Watch Episode Trailer"}
                                        </a>
                                      )}
                                    </div>
                                  </div>
                                )
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {selectedMovie.posterAttribution && (
                <div className="mt-4 text-xs leading-5 text-gray-500">
                  <span>{selectedMovie.posterAttribution}</span>
                  {selectedMovie.posterLicense && <span> · {selectedMovie.posterLicense}</span>}
                  {selectedMovie.posterSourceUrl && (
                    <a href={selectedMovie.posterSourceUrl} target="_blank" rel="noopener noreferrer" className="ml-2 text-red-300 underline">
                      {bn ? "ছবির সূত্র" : "Artwork source"}
                    </a>
                  )}
                </div>
              )}

              {(selectedMovie.metadataSource || selectedMovie.metadataSourceUrl || selectedMovie.metadataAttribution) && (
                <div className="mt-7 rounded-xl border border-white/10 bg-white/5 p-4">
                  <h3 className="mb-2 text-sm font-bold uppercase tracking-wider text-gray-400">
                    {bn ? "তথ্যসূত্র ও লাইসেন্স" : "Metadata Source & License"}
                  </h3>
                  <p className="text-sm text-gray-200">
                    {selectedMovie.metadataSource || "Metadata provider"}
                    {selectedMovie.metadataLicense ? ` · ${selectedMovie.metadataLicense}` : ""}
                  </p>
                  {selectedMovie.metadataAttribution && (
                    <p className="mt-2 text-sm text-gray-400">{selectedMovie.metadataAttribution}</p>
                  )}
                  {selectedMovie.metadataSourceUrl && (
                    <a href={selectedMovie.metadataSourceUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex text-sm font-semibold text-red-300 underline underline-offset-4">
                      {bn ? "মূল তথ্যসূত্র দেখুন" : "View source record"}
                    </a>
                  )}
                </div>
              )}

              {selectedMovie.story && (
                <div className="mt-7">
                  <h3 className="mb-3 text-xl font-bold">
                    {bn ? "কাহিনি" : "Story Overview"}
                  </h3>
                  <p className="leading-7 text-gray-300">
                    {selectedMovie.story}
                  </p>
                </div>
              )}

              {selectedMovie.trailerUrl && (
                <div className="mt-8">
                  <h3 className="mb-3 text-xl font-bold">
                    {bn ? "অফিশিয়াল ট্রেলার" : "Official Trailer"}
                  </h3>
                  <a
                    href={selectedMovie.trailerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex rounded-lg bg-red-600 px-5 py-3 font-semibold text-white transition hover:bg-red-700"
                  >
                    {bn ? "ট্রেলার দেখুন" : "Watch Trailer"}
                  </a>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      <footer className="border-t border-white/10 p-7 text-center text-gray-500">
        © {new Date().getFullYear()} CINEMORA. A World of Stories.
      </footer>
    </main>
  );
}
