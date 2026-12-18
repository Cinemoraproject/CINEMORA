import Link from "next/link";
import { createClient } from "../lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function PeopleDirectoryPage() {
  const supabase = await createClient();
  const { data: people, error } = await supabase
    .from("people")
    .select("id, name, slug, description, person_assets(asset_url, review_status, is_primary)")
    .eq("status", "published")
    .order("name");

  return (
    <main className="min-h-screen bg-[#080b14] px-5 py-10 text-white sm:px-8">
      <div className="mx-auto max-w-7xl">
        <Link href="/" className="text-sm text-red-300 hover:text-red-200">← CINEMORA</Link>
        <p className="mt-8 text-xs font-bold uppercase tracking-[0.3em] text-red-400">CINEMORA PEOPLE</p>
        <h1 className="mt-3 text-4xl font-black sm:text-5xl">Actor & Actress Universe</h1>
        <p className="mt-3 max-w-2xl text-gray-400">Explore verified performers and discover their CINEMORA filmography.</p>
        {error ? <p className="mt-10 text-gray-400">People directory is temporarily unavailable.</p> :
          !people?.length ? <p className="mt-10 text-gray-400">No verified profiles have been published yet.</p> :
          <div className="mt-10 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
            {people.map((person: any) => {
              const portrait = (person.person_assets || []).find((asset: any) => asset.review_status === "approved" && asset.is_primary)
                || (person.person_assets || []).find((asset: any) => asset.review_status === "approved");
              return <Link key={person.id} href={`/people/${person.slug}`} className="group overflow-hidden rounded-xl border border-white/10 bg-white/5 transition hover:border-red-500">
                <div className="aspect-[3/4] overflow-hidden bg-slate-900">
                  {portrait?.asset_url ? <img src={portrait.asset_url} alt={person.name} loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" /> :
                    <div className="flex h-full items-center justify-center p-4 text-center text-4xl font-black text-slate-700">{person.name.slice(0,1)}</div>}
                </div>
                <div className="p-3"><h2 className="font-bold">{person.name}</h2><p className="mt-1 line-clamp-2 text-xs text-gray-400">{person.description || "Explore filmography"}</p></div>
              </Link>;
            })}
          </div>}
      </div>
    </main>
  );
}
