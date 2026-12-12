"use client";
import { useState, useEffect } from "react";
import { createClient } from "@/app/lib/supabase/client";
type Season = {
  season: number;
  episodes: number;
};

type Category =
  | "Movies"
  | "Series"
  | "Anime"
  | "Drama"
  | "TV Shows"
  | "Documentary";

type Movie = {
  title: string;
  year: number;
  type: "Movie" | "Series";
  category: Category;
  genre: string;
  rating: string;
  image: string;
  backdrop: string;
  story: string;
  videoId: string;
  director: string;
  cast: string[];
  runtime?: string;
  language: string;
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
        const formattedMovies: Movie[] = data.map((item) => ({
          title: item.title || "Untitled",
          year: item.release_year || 2026,
          type: item.content_type === "Movie" ? "Movie" : "Series",
          category: categories.includes(item.category as Category)
            ? (item.category as Category)
            : "Movies",
          genre: item.genre || "Unknown",
          rating: String(item.rating ?? "N/A"),
          image: item.poster_url || "",
          backdrop: item.backdrop_url || item.poster_url || "",
          story: item.story || "",
          videoId: "",
          director: item.director || "Unknown",
          cast: item.cast_members || [],
          runtime: item.runtime || undefined,
          language: item.language || "English",
          seasons: [],
        }));

        setMovies(formattedMovies);
      }

      setLoading(false);
    };

    fetchMovies();
  }, []);
  const [search, setSearch] = useState("");
  const [language, setLanguage] = useState<"EN" | "বাংলা">("EN");
  const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null);
  const [activeCategory, setActiveCategory] = useState<Category | "All">("All");

  const bn = language === "বাংলা";
  const filtered = movies.filter((movie) => {
    const matchesSearch = movie.title.toLowerCase().includes(search.toLowerCase());
    const matchesCategory =
      activeCategory === "All" || movie.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <main className="min-h-screen bg-[#080b14] text-white">
      <nav className="flex items-center justify-between border-b border-white/10 px-6 py-5">
        <h1 className="text-2xl font-black tracking-widest text-red-500">
          CINEMORA
        </h1>
        <button
          onClick={() => setLanguage(bn ? "EN" : "বাংলা")}
          className="rounded-full border border-white/30 px-4 py-2 transition hover:border-red-500"
        >
          {language}
        </button>
      </nav>

      <section className="relative flex min-h-[500px] items-center overflow-hidden px-6 py-20 md:min-h-[600px]">
        <img
          src="https://image.tmdb.org/t/p/original/or06FN3Dka5tukK1e9sl16pB3iy.jpg"
          alt="Avengers Endgame"
          className="absolute inset-0 h-full w-full object-cover object-center"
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
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={bn ? "মুভি বা সিরিজ খুঁজুন..." : "Search movies or series..."}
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
              {bn ? categoryLabels[category].bn : categoryLabels[category].en}
            </button>
          ))}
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

        <div className="grid grid-cols-2 gap-5 md:grid-cols-3 lg:grid-cols-4">
          {filtered.map((movie) => (
            <button
              type="button"
              key={movie.title}
              onClick={() => setSelectedMovie(movie)}
              className="rounded-xl border border-white/10 bg-white/5 p-3 text-left transition hover:border-red-500"
            >
              <div className="mb-4 aspect-[2/3] overflow-hidden rounded-lg bg-slate-900">
                <img
                  src={movie.image}
                  alt={movie.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition duration-300 hover:scale-105"
                />
              </div>
              <h3 className="text-lg font-bold">{movie.title}</h3>
              <p className="mt-2 text-sm text-gray-400">
                {movie.year} · {movie.type} · {movie.genre}
              </p>
              <p className="mt-2 text-sm text-yellow-400">★ {movie.rating}</p>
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
      </section>

      {selectedMovie && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setSelectedMovie(null)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={`${selectedMovie.title} details`}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-white/10 bg-[#101522] shadow-2xl"
          >
            <div className="relative h-56 sm:h-80">
              <img
                src={selectedMovie.backdrop}
                alt={selectedMovie.title}
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#101522] via-black/20 to-transparent" />
              <button
                onClick={() => setSelectedMovie(null)}
                aria-label="Close details"
                className="absolute right-4 top-4 rounded-full bg-black/70 px-4 py-2 text-white hover:bg-red-600"
              >
                ✕
              </button>
            </div>

            <div className="relative -mt-16 px-6 pb-8 sm:px-8">
              <div className="flex flex-col gap-5 sm:flex-row">
                <img
                  src={selectedMovie.image}
                  alt={selectedMovie.title}
                  className="w-28 self-start rounded-lg shadow-xl sm:w-36"
                />
                <div className="pt-2">
                  <h2 className="text-2xl font-black sm:text-3xl">
                    {selectedMovie.title}
                  </h2>
                  <p className="mt-3 text-sm text-gray-300">
                    {selectedMovie.year} · {selectedMovie.type} · {selectedMovie.genre}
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
                  <p className="mt-1 font-semibold">{selectedMovie.director}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-gray-500">
                    {bn ? "ভাষা" : "Language"}
                  </p>
                  <p className="mt-1 font-semibold">{selectedMovie.language}</p>
                </div>
                {selectedMovie.runtime && (
                  <div>
                    <p className="text-xs uppercase tracking-wider text-gray-500">
                      {bn ? "সময়কাল" : "Runtime"}
                    </p>
                    <p className="mt-1 font-semibold">{selectedMovie.runtime}</p>
                  </div>
                )}
                {selectedMovie.seasons && (
                  <div>
                    <p className="text-xs uppercase tracking-wider text-gray-500">
                      {bn ? "সিজন" : "Seasons"}
                    </p>
                    <p className="mt-1 font-semibold">
                      {selectedMovie.seasons.length}
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-7">
                <h3 className="mb-3 text-xl font-bold">
                  {bn ? "অভিনয়ে" : "Cast"}
                </h3>
                <div className="flex flex-wrap gap-2">
                  {selectedMovie.cast.map((person) => (
                    <span
                      key={person}
                      className="rounded-full border border-white/10 bg-white/5 px-3 py-2 text-sm text-gray-200"
                    >
                      {person}
                    </span>
                  ))}
                </div>
              </div>

              {selectedMovie.seasons && (
                <div className="mt-7">
                  <h3 className="mb-3 text-xl font-bold">
                    {bn ? "সিজন ও এপিসোড" : "Seasons & Episodes"}
                  </h3>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {selectedMovie.seasons.map((season) => (
                      <div
                        key={season.season}
                        className="rounded-lg border border-white/10 bg-white/5 p-3"
                      >
                        <p className="font-semibold">
                          {bn ? "সিজন" : "Season"} {season.season}
                        </p>
                        <p className="mt-1 text-sm text-gray-400">
                          {season.episodes} {bn ? "টি এপিসোড" : "Episodes"}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-7">
                <h3 className="mb-3 text-xl font-bold">
                  {bn ? "কাহিনি" : "Story Overview"}
                </h3>
                <p className="leading-7 text-gray-300">{selectedMovie.story}</p>
              </div>

              <div className="mt-8">
                <h3 className="mb-3 text-xl font-bold">
                  {bn ? "অফিশিয়াল ট্রেলার" : "Official Trailer"}
                </h3>
                <div className="aspect-video overflow-hidden rounded-xl border border-white/10 bg-black">
                  <iframe
                    className="h-full w-full"
                    src={`https://www.youtube-nocookie.com/embed/${selectedMovie.videoId}`}
                    title={`${selectedMovie.title} trailer`}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allowFullScreen
                  />
                </div>
                <a
                  href={`https://www.youtube.com/watch?v=${selectedMovie.videoId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex rounded-full bg-red-600 px-6 py-3 font-bold transition hover:bg-red-700"
                >
                  ▶ {bn ? "YouTube-এ দেখুন" : "Watch on YouTube"}
                </a>
              </div>
            </div>
          </section>
        </div>
      )}

      <footer className="border-t border-white/10 p-7 text-center text-gray-500">
        © 2026 CINEMORA. A World of Stories.
      </footer>
    </main>
  );
}
