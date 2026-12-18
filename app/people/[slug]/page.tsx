"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { createClient } from "../../lib/supabase/client";

type Person = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  birth_date: string | null;
  death_date: string | null;
  profile_image_url: string | null;
  profile_image_review_status: string;
  profile_image_attribution: string | null;
  metadata_source_url: string;
};
type FilmCredit = {
  contentId: string;
  title: string;
  slug: string;
  type: string;
  category: string;
  year: number | null;
  poster: string;
  character: string;
};

export default function PersonProfilePage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const [person, setPerson] = useState<Person | null>(null);
  const [filmography, setFilmography] = useState<FilmCredit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [bn, setBn] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function loadProfile() {
      setLoading(true);
      const supabase = createClient();
      const { data: personData, error: personError } = await supabase
        .from("people")
        .select("id, slug, name, description, birth_date, death_date, profile_image_url, profile_image_review_status, profile_image_attribution, metadata_source_url")
        .eq("slug", slug)
        .eq("status", "published")
        .maybeSingle();
      if (personError || !personData) {
        if (!cancelled) {
          setError(personError?.message || "This profile is not available yet.");
          setPerson(null);
          setFilmography([]);
          setLoading(false);
        }
        return;
      }

      const { data: credits, error: creditsError } = await supabase
        .from("content_cast")
        .select("content_id, character_name, credit_order, content:contents!inner(id, title, slug, content_type, category, release_year, poster_url, status)")
        .eq("person_id", personData.id)
        .eq("role_type", "actor")
        .eq("content.status", "published")
        .order("credit_order", { ascending: true });
      if (creditsError) console.error("Filmography lookup error:", creditsError);

      const contentIds = (credits || []).map((row: any) => row.content_id);
      const { data: assets } = contentIds.length
        ? await supabase.from("content_assets")
            .select("content_id, asset_url, is_primary")
            .in("content_id", contentIds)
            .eq("asset_type", "poster")
            .eq("review_status", "approved")
        : { data: [] };
      const posters = new Map<string, string>();
      (assets || []).forEach((asset: any) => {
        if (asset.is_primary || !posters.has(asset.content_id)) posters.set(asset.content_id, asset.asset_url);
      });

      const rows: FilmCredit[] = (credits || []).flatMap((row: any) => {
        const content = Array.isArray(row.content) ? row.content[0] : row.content;
        if (!content) return [];
        return [{
          contentId: content.id,
          title: content.title,
          slug: content.slug,
          type: content.content_type,
          category: content.category || "",
          year: content.release_year,
          poster: posters.get(content.id) || content.poster_url || "",
          character: row.character_name || "",
        }];
      });
      if (!cancelled) {
        setPerson(personData as Person);
        setFilmography(rows);
        setError("");
        setLoading(false);
      }
    }
    void loadProfile();
    return () => { cancelled = true; };
  }, [slug]);

  const showPortrait = person?.profile_image_url && person.profile_image_review_status === "approved";

  return (
    <main className="min-h-screen bg-[#080b14] text-white">
      <nav className="flex items-center justify-between border-b border-white/10 px-5 py-5 sm:px-8">
        <Link href="/" className="text-xl font-black tracking-widest text-red-500">CINEMORA</Link>
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => setBn((value) => !value)} className="rounded-full border border-white/20 px-3 py-2 text-sm">{bn ? "EN" : "বাংলা"}</button>
          <Link href="/" className="rounded-lg bg-white/10 px-4 py-2 text-sm hover:bg-red-600">{bn ? "হোম" : "Home"}</Link>
        </div>
      </nav>

      <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        {loading ? (
          <p className="py-20 text-center text-gray-400">{bn ? "প্রোফাইল লোড হচ্ছে..." : "Loading profile..."}</p>
        ) : error || !person ? (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-10 text-center">
            <h1 className="text-2xl font-bold">{bn ? "প্রোফাইল পাওয়া যায়নি" : "Profile unavailable"}</h1>
            <p className="mt-3 text-gray-400">{error}</p>
            <Link href="/" className="mt-6 inline-flex rounded-lg bg-red-600 px-5 py-3 font-semibold">{bn ? "হোমে ফিরে যাও" : "Back to CINEMORA"}</Link>
          </div>
        ) : (
          <>
            <section className="flex flex-col gap-7 rounded-2xl border border-white/10 bg-white/5 p-6 sm:flex-row sm:p-8">
              {showPortrait ? (
                <img src={person.profile_image_url || ""} alt={person.name} className="h-64 w-48 rounded-xl object-cover" />
              ) : (
                <div className="flex h-64 w-48 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-800 to-slate-950 text-6xl font-black text-slate-400">{person.name.slice(0,1)}</div>
              )}
              <div className="flex-1">
                <p className="text-sm font-bold uppercase tracking-[0.25em] text-red-400">{bn ? "অভিনেতা / অভিনেত্রী" : "Actor / Actress"}</p>
                <h1 className="mt-3 text-3xl font-black sm:text-4xl">{person.name}</h1>
                {person.birth_date && <p className="mt-3 text-sm text-gray-400">{bn ? "জন্ম" : "Born"}: {person.birth_date}{person.death_date ? ` · ${bn ? "মৃত্যু" : "Died"}: ${person.death_date}` : ""}</p>}
                {person.description && <p className="mt-5 max-w-3xl leading-7 text-gray-300">{person.description}</p>}
                {showPortrait && person.profile_image_attribution && <p className="mt-5 text-xs leading-5 text-gray-500">{person.profile_image_attribution}</p>}
                <p className="mt-5 text-xs text-gray-500">{bn ? "তথ্যসূত্র" : "Profile data"}: Wikidata · CC0</p>
              </div>
            </section>

            <section className="mt-10">
              <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-sm font-bold uppercase tracking-[0.2em] text-red-400">{bn ? "কাজের তালিকা" : "Career Library"}</p>
                  <h2 className="mt-2 text-2xl font-black">{bn ? "মুভি ও সিরিজ" : "Movies & Series"}</h2>
                </div>
                <p className="text-sm text-gray-400">{filmography.length} {bn ? "টি শিরোনাম" : "titles"}</p>
              </div>
              {filmography.length === 0 ? (
                <p className="rounded-xl border border-white/10 bg-white/5 p-8 text-center text-gray-400">{bn ? "এখনো কোনো প্রকাশিত সিনেমা বা সিরিজের সঙ্গে যুক্ত করা হয়নি।" : "No published movies or series are linked to this profile yet."}</p>
              ) : (
                <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
                  {filmography.map((item) => (
                    <article key={`${item.contentId}-${item.character}`} className="overflow-hidden rounded-xl border border-white/10 bg-white/5">
                      <div className="aspect-[2/3] bg-slate-900">
                        {item.poster ? <img src={item.poster} alt={item.title} loading="lazy" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center p-4 text-center font-semibold text-slate-500">{item.title}</div>}
                      </div>
                      <div className="p-3">
                        <h3 className="font-bold">{item.title}</h3>
                        <p className="mt-1 text-xs text-gray-400">{item.year || ""}{item.year ? " · " : ""}{item.type}{item.category ? ` · ${item.category}` : ""}</p>
                        {item.character && <p className="mt-2 text-xs text-red-300">{bn ? "চরিত্র" : "As"}: {item.character}</p>}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
      <footer className="border-t border-white/10 p-7 text-center text-sm text-gray-500">© {new Date().getFullYear()} CINEMORA. A World of Stories.</footer>
    </main>
  );
}
