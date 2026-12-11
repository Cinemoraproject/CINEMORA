
"use client";

import { useState } from "react";

const movies = [
  { title: "Avengers: Endgame", year: 2019, type: "Movie", genre: "Action" },
  { title: "Interstellar", year: 2014, type: "Movie", genre: "Sci-Fi" },
  { title: "Stranger Things", year: 2016, type: "Series", genre: "Sci-Fi" },
  { title: "Breaking Bad", year: 2008, type: "Series", genre: "Drama" },
  { title: "Inception", year: 2010, type: "Movie", genre: "Thriller" },
{ id:5,title:"The Last of Us",year:2023,genre:"Drama",rating:"8.7",type:"Series",image:"https://image.tmdb.org/t/p/w500/uDgy6hy.list.jpg",description:"A hardened survivor takes charge of a 14-year-old girl who may be humanity's last hope."},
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
      <nav className="flex items-center justify-between px-6 py-5 border-b border-white/10">
        <h1 className="text-2xl font-black tracking-widest text-red-500">
          CINEMORA
        </h1>
        <button
          onClick={() => setLanguage(bn ? "EN" : "বাংলা")}
          className="rounded-full border border-white/30 px-4 py-2"
        >
          {language}
        </button>
      </nav>

      <section className="px-6 py-20 text-center bg-gradient-to-b from-red-950/60 to-transparent">
        <p className="text-red-400 tracking-[0.3em] mb-4">
          YOUR WORLD OF STORIES
        </p>
        <h2 className="text-4xl md:text-6xl font-black mb-5">
          {bn ? "সিনেমার নতুন জগৎ" : "Discover Your Next Story"}
        </h2>
        <p className="text-gray-400 mb-8">
          {bn
            ? "তোমার পছন্দের মুভি ও সিরিজ খুঁজে নাও।"
            : "Explore movies and series from around the world."}
        </p>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={bn ? "মুভি বা সিরিজ খুঁজুন..." : "Search movies or series..."}
          className="w-full max-w-xl rounded-full bg-white/10 border border-white/20 px-6 py-4 outline-none focus:border-red-500"
        />
      </section>

      <section className="px-6 py-10 max-w-7xl mx-auto">
        <h2 className="text-2xl font-bold mb-7">
          {bn ? "জনপ্রিয় মুভি ও সিরিজ" : "Popular Movies & Series"}
        </h2>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-5">
          {filtered.map((movie) => (
            <article
              key={movie.title}
              className="rounded-xl bg-white/5 border border-white/10 p-5 hover:border-red-500 transition"
            >
              <div className="h-28 rounded-lg bg-gradient-to-br from-red-950 to-slate-800 flex items-center justify-center mb-4">
                <span className="text-3xl">🎬</span>
              </div>
              <h3 className="font-bold text-lg">{movie.title}</h3>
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

      <footer className="text-center text-gray-500 border-t border-white/10 p-7">
        © 2026 CINEMORA. A World of Stories.
      </footer>
    </main>
  );
}
