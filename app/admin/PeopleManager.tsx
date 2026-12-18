"use client";

import { useEffect, useState } from "react";
import { createClient } from "../lib/supabase/client";

type Person = {
  id: string;
  wikidata_id: string;
  slug: string;
  name: string;
  description: string | null;
  birth_date: string | null;
  death_date: string | null;
  profile_image_url: string | null;
  profile_image_source_url: string | null;
  profile_image_license: string | null;
  profile_image_attribution: string | null;
  profile_image_review_status: "pending" | "approved" | "rejected";
  metadata_source_url: string;
  metadata_license: string;
  metadata_attribution: string;
  status: "pending" | "published" | "rejected";
};

export default function PeopleManager() {
  const supabase = createClient();
  const [people, setPeople] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  async function loadPeople() {
    setLoading(true);
    const { data, error } = await supabase.from("people").select("*").order("created_at", { ascending: false });
    if (error) setMessage(error.message);
    else setPeople((data || []) as Person[]);
    setLoading(false);
  }

  useEffect(() => { void loadPeople(); }, []);

  async function updatePerson(id: string, patch: Partial<Person>, success: string) {
    const { error } = await supabase.from("people").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) setMessage(error.message);
    else { setMessage(success); await loadPeople(); }
  }

  return (
    <section className="space-y-4">
      <div className="rounded-xl border border-white/10 bg-white/5 p-4">
        <h3 className="font-bold">Actor & Actress Profile Review</h3>
        <p className="mt-1 text-sm text-gray-400">Approve a person profile and its portrait separately. Public pages only show published profiles and approved, properly attributed portraits.</p>
      </div>
      {message && <p role="status" className="rounded-lg border border-white/10 bg-white/5 p-3 text-sm text-gray-300">{message}</p>}
      {loading ? <p className="py-10 text-center text-gray-400">Loading people...</p> : people.length === 0 ? (
        <p className="py-10 text-center text-gray-400">No people profiles have been added yet.</p>
      ) : people.map((person) => (
        <article key={person.id} className="rounded-xl border border-white/10 bg-white/5 p-4">
          <div className="flex flex-col gap-4 sm:flex-row">
            {person.profile_image_url ? (
              <img src={person.profile_image_url} alt={person.name} className="h-32 w-24 rounded-lg object-cover" />
            ) : (
              <div className="flex h-32 w-24 items-center justify-center rounded-lg bg-slate-800 text-2xl font-bold text-slate-400">{person.name.slice(0,1)}</div>
            )}
            <div className="min-w-0 flex-1">
              <h4 className="text-lg font-bold">{person.name}</h4>
              <p className="text-xs text-gray-500">{person.wikidata_id} · {person.birth_date || "Birth date not listed"}</p>
              {person.description && <p className="mt-2 text-sm text-gray-300">{person.description}</p>}
              <p className="mt-2 text-xs text-gray-400">Profile: {person.status} · Portrait: {person.profile_image_review_status}</p>
              {person.profile_image_license && <p className="mt-2 text-xs text-gray-300">Photo license: {person.profile_image_license}</p>}
              {person.profile_image_attribution && <p className="mt-1 text-xs text-gray-500">{person.profile_image_attribution}</p>}
              <div className="mt-2 flex flex-wrap gap-3 text-xs">
                <a href={person.metadata_source_url} target="_blank" rel="noopener noreferrer" className="text-red-300 underline">Wikidata record</a>
                {person.profile_image_source_url && <a href={person.profile_image_source_url} target="_blank" rel="noopener noreferrer" className="text-red-300 underline">Portrait license source</a>}
              </div>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {person.status !== "published" && (
              <button type="button" onClick={() => updatePerson(person.id, { status: "published" }, "Person profile published.")}
                className="rounded-lg bg-green-700 px-3 py-2 text-sm font-semibold hover:bg-green-600">Publish profile</button>
            )}
            {person.status !== "rejected" && (
              <button type="button" onClick={() => updatePerson(person.id, { status: "rejected" }, "Person profile rejected.")}
                className="rounded-lg border border-red-500/40 px-3 py-2 text-sm text-red-300 hover:bg-red-950/40">Reject profile</button>
            )}
            {person.profile_image_url && person.profile_image_review_status !== "approved" && (
              <button type="button" onClick={() => updatePerson(person.id, { profile_image_review_status: "approved" }, "Portrait approved for public display.")}
                className="rounded-lg border border-white/20 px-3 py-2 text-sm hover:border-red-500">Approve portrait</button>
            )}
            {person.profile_image_url && person.profile_image_review_status !== "rejected" && (
              <button type="button" onClick={() => updatePerson(person.id, { profile_image_review_status: "rejected" }, "Portrait rejected; it will not be displayed publicly.")}
                className="rounded-lg border border-white/15 px-3 py-2 text-sm text-gray-300">Reject portrait</button>
            )}
          </div>
        </article>
      ))}
    </section>
  );
}
