"use client";

import { useState } from "react";

const movies = [
  {
    title: "Avengers: Endgame",
    year: 2019,
    type: "Movie",
    genre: "Action",
    rating: "8.4",
    image: "https://image.tmdb.org/t/p/w500/or06FN3Dka5tukK1e9sl16pB3iy.jpg",
    backdrop: "https://image.tmdb.org/t/p/original/or06FN3Dka5tukK1e9sl16pB3iy.jpg",
    story: "After the devastating events of Infinity War, the Avengers assemble once more to reverse Thanos' actions and restore balance to the universe.",
    trailer: "https://www.youtube.com/results?search_query=Avengers+Endgame+official+trailer",
  },
  {
    title: "Interstellar",
    year: 2014,
    type: "Movie",
    genre: "Sci-Fi",
    rating: "8.7",
    image: "https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg",
    backdrop: "https://image.tmdb.org/t/p/original/xJHokMbljvjADYdit5fK5VQsXEG.jpg",
    story: "A team of explorers travels beyond this galaxy to discover whether mankind has a future among the stars.",
    trailer: "https://www.youtube.com/results?search_query=Interstellar+official+trailer",
  },
  {
    title: "Stranger Things",
    year: 2016,
    type: "Series",
    genre: "Sci-Fi",
    rating: "8.6",
    image: "https://image.tmdb.org/t/p/w500/x2LSRK2Cm7MZhjluni1msVJ3wDF.jpg",
    backdrop: "https://image.tmdb.org/t/p/original/56v2KjBlU4XaOv9rVYEQypROD7P.jpg",
    story: "When a young boy disappears, a small town uncovers a mystery involving secret experiments and supernatural forces.",
    trailer: "https://www.youtube.com/results?search_query=Stranger+Things+official+trailer",
  },
  {
    title: "Breaking Bad",
    year: 2008,
    type: "Series",
    genre: "Drama",
    rating: "9.5",
    image: "https://image.tmdb.org/t/p/w500/ztkUQFLlC19CCMYHW9o1zWhJRNq.jpg",
    backdrop: "https://image.tmdb.org/t/p/original/tsRy63Mu5cu8etL1X7ZLyf7UP1M.jpg",
    story: "A chemistry teacher diagnosed with cancer turns to manufacturing illegal drugs to secure his family's future.",
    trailer: "https://www.youtube.com/results?search_query=Breaking+Bad+official+trailer",
  },
  {
    title: "Inception",
    year: 2010,
    type: "Movie",
    genre: "Thriller",
    rating: "8.8",
    image: "https://image.tmdb.org/t/p/w500/oYuLEt3zVCKq57qu2F8dT7NIa6f.jpg",
    backdrop: "https://image.tmdb.org/t/p/original/s3TBrRGB1iav7gFOCNx3H31MoES.jpg",
    story: "A skilled thief who steals secrets through dreams is given a seemingly impossible task: planting an idea in someone's mind.",
    trailer: "https://www.youtube.com/results?search_query=Inception+official+trailer",
  },
  {
    title: "The Witcher",
    year: 2019,
    type: "Series",
    genre: "Fantasy",
    rating: "7.9",
    image: "https://image.tmdb.org/t/p/w500/cZ0d3rtvXPVvuiX22sP79K3Hmjz.jpg",
    backdrop: "https://image.tmdb.org/t/p/original/jBJWaqoSCiARWtfV0GlqHrcdidd.jpg",
    story: "Geralt of Rivia, a mutated monster hunter, struggles to find his place in a world where people often prove more wicked than beasts.",
    trailer: "https://www.youtube.com/results?search_query=The+Witcher+official+trailer",
  },
];

export default function Home() {
  const [search, setSearch] = useState("");
  const [language, setLanguage] = useState("EN");
  const [selectedMovie, setSelectedMovie] =
    useState<(typeof movies)[number] | null>(null);

  const bn = language === "বাংলা";
  const filtered = movies.filter((movie) =>
    movie.title.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <main className="min-h-screen bg-[#080b14] text-white">
      <nav className="flex items-center justify-between px-6 py-5 border-b border-white/10">
        <h1 className="text-2xl font-black tracking-widest text-red-500">
          CINEMORA
        </h1>
        <button
          onClick={() => setLanguage(bn ? "EN" : "বাংলা")}
          className="rounded-full border border-white/30 px-4 py-2 hover:border-red-500 transition"
        >
          {language}
        </button>
      </nav>

      <section className="relative min-h-[500px] md:min-h-[600px] flex items-center overflow-hidden px-6 py-20">
        <img
          src="https://image.tmdb.org/t/p/original/or06FN3Dka5tukK1e9sl16pB3iy.jpg"
          alt="Avengers Endgame"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#080b14] via-[#080b14]/80 to-transparent" />
        <div className="absolute inset-0 bg-black/20" />
        <div className="relative z-10 max-w-3xl">
          <p className="text-red-400 tracking-[0.3em] mb-5 font-bold">
            CINEMORA ORIGINAL COLLECTION
          </p>
          <h2 className="text-4xl md:text-6xl font-black mb-5">
            {bn ? "তোমার সিনেমার নতুন জগৎ" : "Discover Your Next Story"}
          </h2>
          <p className="text-gray-300 text-lg mb-8">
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
            className="bg-red-600 hover:bg-red-700 px-8 py-3 rounded-full font-bold transition"
          >
            {bn ? "এখনই ঘুরে দেখো" : "Explore Now"}
          </button>
        </div>
      </section>

      <section className="px-6 py-12 text-center">
        <h2 className="text-3xl font-bold mb-4">
          {bn ? "তোমার পছন্দের সিনেমা খুঁজুন" : "Find Your Favorite"}
        </h2>
        <p className="text-gray-400 mb-7">
          {bn
            ? "মুভি ও সিরিজের নাম লিখে সার্চ করো।"
            : "Search for your favorite movies and series."}
        </p>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={
            bn ? "মুভি বা সিরিজ খুঁজুন..." : "Search movies or series..."
          }
          className="w-full max-w-xl rounded-full bg-white/10 border border-white/20 px-6 py-4 outline-none focus:border-red-500"
        />
      </section>

      <section id="movies" className="px-6 py-10 max-w-7xl mx-auto">
        <h2 className="text-2xl font-bold mb-7">
          {bn ? "জনপ্রিয় মুভি ও সিরিজ" : "Popular Movies & Series"}
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
          {filtered.map((movie) => (
            <article
              key={movie.title}
              onClick={() => setSelectedMovie(movie)}
              className="cursor-pointer rounded-xl bg-white/5 border border-white/10 p-3 hover:border-red-500 transition"
            >
              <div className="aspect-[2/3] overflow-hidden rounded-lg mb-4 bg-slate-900">
                <img
                  src={movie.image}
                  alt={movie.title}
                  loading="lazy"
                  className="w-full h-full object-cover hover:scale-105 transition duration-300"
                />
              </div>
              <h3 className="font-bold text-lg">{movie.title}</h3>
              <p className="text-gray-400 text-sm mt-2">
                {movie.year} · {movie.type} · {movie.genre}
              </p>
              <p className="text-yellow-400 text-sm mt-2">★ {movie.rating}</p>
            </article>
          ))}
        </div>
        {filtered.length === 0 && (
          <p className="text-center text-gray-400 py-10">
            {bn ? "কিছু পাওয়া যায়নি।" : "No results found."}
          </p>
        )}
      </section>

      {selectedMovie && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setSelectedMovie(null)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={`${selectedMovie.title} details`}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-white/10 bg-[#101522] shadow-2xl"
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

            <div className="relative -mt-16 px-6 pb-7 sm:px-8">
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

              <div className="mt-7">
                <h3 className="mb-3 text-xl font-bold">
                  {bn ? "কাহিনি" : "Story Overview"}
                </h3>
                <p className="leading-7 text-gray-300">
                  {selectedMovie.story}
                </p>
              </div>

              <a
                href={selectedMovie.trailer}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-7 inline-flex rounded-full bg-red-600 px-7 py-3 font-bold transition hover:bg-red-700"
              >
                ▶ {bn ? "ট্রেলার দেখুন" : "Watch Trailer"}
              </a>
            </div>
          </section>
        </div>
      )}

      <footer className="text-center text-gray-500 border-t border-white/10 p-7">
        © 2026 CINEMORA. A World of Stories.
      </footer>
    </main>
  );
}
