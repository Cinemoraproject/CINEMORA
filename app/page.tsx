
"use client";

import { useState } from "react";

const movies = [
  {
    title: "Avengers: Endgame",
    year: 2019,
    type: "Movie",
    genre: "Action",
    image: "https://image.tmdb.org/t/p/w500/or06FN3Dka5tukK1e9sl16pB3iy.jpg",
  },
  {
    title: "Interstellar",
    year: 2014,
    type: "Movie",
    genre: "Sci-Fi",
    image: "https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg",
  },
  {
    title: "Stranger Things",
    year: 2016,
    type: "Series",
    genre: "Sci-Fi",
    image: "https://image.tmdb.org/t/p/w500/x2LSRK2Cm7MZhjluni1msVJ3wDF.jpg",
  },
  {
    title: "Breaking Bad",
    year: 2008,
    type: "Series",
    genre: "Drama",
    image: "https://image.tmdb.org/t/p/w500/ztkUQFLlC19CCMYHW9o1zWhJRNq.jpg",
  },
  {
    title: "Inception",
    year: 2010,
    type: "Movie",
    genre: "Thriller",
    image: "https://image.tmdb.org/t/p/w500/oYuLEt3zVCKq57qu2F8dT7NIa6f.jpg",
  },
  {
    title: "The Witcher",
    year: 2019,
    type: "Series",
    genre: "Fantasy",
    image: "https://image.tmdb.org/t/p/w500/cZ0d3rtvXPVvuiX22sP79K3Hmjz.jpg",
  },
];

export default function Home() {
  const [search, setSearch] = useState("");
  const [language, setLanguage] = useState("EN");

  const bn = language === "বাংলা";

  const filtered = movies.filter((movie) =>
    movie.title.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <main className="min-h-screen bg-[#080b14] text-white">

      {/* Navigation */}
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

      {/* Hero Banner */}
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
            {bn
              ? "তোমার সিনেমার নতুন জগৎ"
              : "Discover Your Next Story"}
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

      {/* Search Box */}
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

      {/* Movie Collection */}
      <section id="movies" className="px-6 py-10 max-w-7xl mx-auto">

        <h2 className="text-2xl font-bold mb-7">
          {bn ? "জনপ্রিয় মুভি ও সিরিজ" : "Popular Movies & Series"}
        </h2>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">

          {filtered.map((movie) => (
            <article
              key={movie.title}
              className="rounded-xl bg-white/5 border border-white/10 p-3 hover:border-red-500 transition"
            >

              <div className="aspect-[2/3] overflow-hidden rounded-lg mb-4 bg-slate-900">

                <img
                  src={movie.image}
                  alt={movie.title}
                  loading="lazy"
                  className="w-full h-full object-cover hover:scale-105 transition duration-300"
                />

              </div>

              <h3 className="font-bold text-lg">
                {movie.title}
              </h3>

              <p className="text-gray-400 text-sm mt-2">
                {movie.year} · {movie.type} · {movie.genre}
              </p>

            </article>
          ))}

        </div>

        {filtered.length === 0 && (
          <p className="text-center text-gray-400 py-10">
            {bn ? "কিছু পাওয়া যায়নি।" : "No results found."}
          </p>
        )}

      </section>

      {/* Footer */}
      <footer className="text-center text-gray-500 border-t border-white/10 p-7">
        © 2026 CINEMORA. A World of Stories.
      </footer>

    </main>
  );
}
