
"use client";

import { useState } from "react";

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState("Dashboard");

  const menu = ["Dashboard", "Add Content", "Movies", "Series", "Users", "Settings"];

  return (
    <main className="min-h-screen bg-[#080b14] text-white">
      <header className="flex items-center justify-between border-b border-white/10 px-6 py-5">
        <h1 className="text-2xl font-black tracking-widest text-red-500">
          CINEMORA <span className="text-white">ADMIN</span>
        </h1>
        <a href="/" className="rounded-lg bg-white/10 px-4 py-2 hover:bg-red-600">
          View Website
        </a>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 p-6 md:grid-cols-[220px_1fr]">
        <aside className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <h2 className="mb-5 text-sm font-bold uppercase tracking-widest text-gray-500">
            Management
          </h2>
          <nav className="space-y-2">
            {menu.map((item) => (
              <button
                key={item}
                onClick={() => setActiveTab(item)}
                className={`w-full rounded-lg px-4 py-3 text-left transition ${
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
          <h2 className="mb-6 text-3xl font-black">{activeTab}</h2>

          {activeTab === "Dashboard" && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {["Movies", "Series", "Pending Approval"].map((item) => (
                <div key={item} className="rounded-2xl border border-white/10 bg-white/5 p-6">
                  <p className="text-gray-400">{item}</p>
                  <p className="mt-3 text-3xl font-black">0</p>
                </div>
              ))}
            </div>
          )}

          {activeTab === "Add Content" && <AddContent />}

          {activeTab !== "Dashboard" && activeTab !== "Add Content" && (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
              <p className="text-gray-300">
                {activeTab} management will be connected to Supabase in the next step.
              </p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function AddContent() {
  const [title, setTitle] = useState("");
  const [type, setType] = useState("movie");
  const [category, setCategory] = useState("Movies");
  const [year, setYear] = useState("");
  const [poster, setPoster] = useState("");
  const [description, setDescription] = useState("");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        alert("Dashboard form ready. Supabase connection is the next step.");
      }}
      className="max-w-2xl space-y-5 rounded-2xl border border-white/10 bg-white/5 p-6"
    >
      <div>
        <label className="mb-2 block text-sm text-gray-300">Content Title</label>
        <input required value={title} onChange={(e) => setTitle(e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-black/30 p-3 outline-none focus:border-red-500" />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className="mb-2 block text-sm text-gray-300">Type</label>
          <select value={type} onChange={(e) => setType(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-[#101522] p-3">
            <option value="movie">Movie</option>
            <option value="series">Series</option>
          </select>
        </div>

        <div>
          <label className="mb-2 block text-sm text-gray-300">Category</label>
          <select value={category} onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-[#101522] p-3">
            {["Movies", "Series", "Anime", "Drama", "TV Shows", "Documentary"].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="mb-2 block text-sm text-gray-300">Release Year</label>
        <input type="number" value={year} onChange={(e) => setYear(e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-black/30 p-3 outline-none focus:border-red-500" />
      </div>

      <div>
        <label className="mb-2 block text-sm text-gray-300">Poster Image URL</label>
        <input type="url" value={poster} onChange={(e) => setPoster(e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-black/30 p-3 outline-none focus:border-red-500" />
      </div>

      <div>
        <label className="mb-2 block text-sm text-gray-300">Story / Description</label>
        <textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-black/30 p-3 outline-none focus:border-red-500" />
      </div>

      <button type="submit" className="w-full rounded-lg bg-red-600 py-3 font-bold transition hover:bg-red-700">
        Save Content
      </button>
    </form>
  );
}
