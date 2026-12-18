import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "../../lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function PersonProfilePage({ params }: { params: { slug: string } }) {
  const supabase = await createClient();
  const { data: person, error } = await supabase
    .from("people")
    .select("id, name, slug, description, birth_date, death_date, wikidata_id, metadata_source_url, metadata_license, metadata_attribution, person_assets(id, asset_url, source_page_url, creator_name, license_code, license_url, attribution_text, review_status, is_primary)")
    .eq("slug", params.slug)
    .eq("status", "published")
    .maybeSingle();

  if (error || !person) notFound();

  const { data: credits } = await supabase
    .from("content_cast")
    .select("id, character_name, role_type, credit_order, contents!inner(id, title, slug, content_type, release_year, category, status, content_assets(asset_type, asset_url, review_status, is_primary))")
    .eq("person_id", person.id)
    .eq("contents.status", "published")
    .order("credit_order");

  const portrait = (person.person_assets || []).find((asset: any) => asset.review_status === "approved" && asset.is_primary)
    || (person.person_assets || []).find((asset: any) => asset.review_status === "approved");
  const filmography = (credits || []).map((credit: any) => {
    const content = Array.isArray(credit.contents) ? credit.contents[0] : credit.contents;
    const poster = (content?.content_assets || []).find((asset: any) => asset.asset_type === "poster" && asset.review_status === "approved" && asset.is_primary)
      || (content?.content_assets || []).find((asset: any) => asset.asset_type === "poster" && asset.review_status === "approved");
    return { ...credit, content, posterUrl: poster?.asset_url || "" };
  }).filter((credit: any) => credit.content);

  return (
    <main className="min-h-screen bg-[#080b14] text-white">
      <header className="border-b border-white/10 px-5 py-5 sm:px-8">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <Link href="/" className="text-xl font-black tracking-widest text-red-500">CINEMORA</Link>
          <Link href="/people" className="text-sm text-gray-300 hover:text-white">People directory</Link>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        <section className="grid gap-8 md:grid-cols-[260px_1fr]">
          <div className="aspect-[3/4] overflow-hidden rounded-2xl border border-white/10 bg-slate-900">
            {portrait?.asset_url ? <img src={portrait.asset_url} alt={person.name} className="h-full w-full object-cover" /> :
              <div className="flex h-full items-center justify-center text-7xl font-black text-slate-700">{person.name.slice(0,1)}</div>}
          </div>
          <div className="self-center">
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-red-400">CINEMORA PEOPLE</p>
            <h1 className="mt-3 text-4xl font-black sm:text-5xl">{person.name}</h1>
            <p className="mt-5 max-w-3xl leading-7 text-gray-300">{person.description || "Biography information has not been added yet."}</p>
            <div className="mt-6 flex flex-wrap gap-5 text-sm text-gray-400">
              {person.birth_date && <span>Born: {person.birth_date}</span>}
              {person.death_date && <span>Died: {person.death_date}</span>}
            </div>
            {portrait && <div className="mt-6 text-xs leading-5 text-gray-500">
              Portrait: {portrait.attribution_text} · {portrait.license_code}
              {portrait.source_page_url && <> · <a href={portrait.source_page_url} target="_blank" rel="noopener noreferrer" className="text-red-300 underline">Image source</a></>}
              {portrait.license_url && <> · <a href={portrait.license_url} target="_blank" rel="noopener noreferrer" className="text-red-300 underline">License</a></>}
            </div>}
            <a href={person.metadata_source_url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block text-xs text-gray-500 underline">Biography source · {person.metadata_license} · {person.metadata_attribution}</a>
          </div>
        </section>

        <section className="mt-14">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div><p className="text-xs font-bold uppercase tracking-[0.25em] text-red-400">Filmography</p><h2 className="mt-2 text-3xl font-black">CINEMORA titles</h2></div>
            <span className="text-sm text-gray-400">{filmography.length} credited title(s)</span>
          </div>
          {!filmography.length ? <p className="mt-8 rounded-xl border border-white/10 bg-white/5 p-6 text-gray-400">No published CINEMORA titles are linked to this profile yet.</p> :
            <div className="mt-7 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
              {filmography.map((credit: any) => <article key={credit.id} className="overflow-hidden rounded-xl border border-white/10 bg-white/5">
                <div className="aspect-[2/3] bg-slate-900">
                  {credit.posterUrl ? <img src={credit.posterUrl} alt={credit.content.title} loading="lazy" className="h-full w-full object-cover" /> :
                    <div className="flex h-full items-center justify-center p-4 text-center font-bold text-slate-600">{credit.content.title}</div>}
                </div>
                <div className="p-3"><h3 className="font-bold">{credit.content.title}</h3>
                  <p className="mt-1 text-xs text-gray-400">{credit.content.release_year || "Year unknown"} · {credit.content.category || credit.content.content_type}</p>
                  {credit.character_name && <p className="mt-2 text-xs text-red-300">as {credit.character_name}</p>}
                </div>
              </article>)}
            </div>}
        </section>
      </div>
      <footer className="mt-16 border-t border-white/10 p-7 text-center text-xs text-gray-500">© {new Date().getFullYear()} CINEMORA · A World of Stories</footer>
    </main>
  );
}
