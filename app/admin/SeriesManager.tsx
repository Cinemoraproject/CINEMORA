
"use client";

import { useEffect, useState } from "react";
import { createClient } from "../lib/supabase/client";

type Series = {
  id: string;
  title: string;
};

type Season = {
  id: string;
  content_id: string;
  season_number: number;
  title: string | null;
  release_year: number | null;
  status: string;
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
  status: string;
};

const inputClass =
  "w-full rounded-lg border border-white/10 bg-[#101522] p-3 text-white outline-none focus:border-red-500";

function isValidHttpUrl(value: string) {
  if (!value.trim()) return true;

  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export default function SeriesManager({
  series,
}: {
  series: Series[];
}) {
  const supabase = createClient();

  const [selectedSeries, setSelectedSeries] = useState("");
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [selectedSeason, setSelectedSeason] = useState("");
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const [seasonNumber, setSeasonNumber] = useState("");
  const [seasonTitle, setSeasonTitle] = useState("");
  const [seasonYear, setSeasonYear] = useState("");
  const [editingSeason, setEditingSeason] = useState<string | null>(null);

  const [episodeNumber, setEpisodeNumber] = useState("");
  const [episodeTitle, setEpisodeTitle] = useState("");
  const [description, setDescription] = useState("");
  const [thumbnail, setThumbnail] = useState("");
  const [trailer, setTrailer] = useState("");
  const [runtime, setRuntime] = useState("");
  const [releaseDate, setReleaseDate] = useState("");
  const [editingEpisode, setEditingEpisode] = useState<string | null>(null);

  async function loadSeasons() {
    if (!selectedSeries) {
      setSeasons([]);
      setEpisodes([]);
      setSelectedSeason("");
      return;
    }

    setLoading(true);

    const { data, error } = await supabase
      .from("series_seasons")
      .select("*")
      .eq("content_id", selectedSeries)
      .order("season_number");

    if (error) {
      setMessage("Season error: " + error.message);
    } else {
      setSeasons((data || []) as Season[]);
    }

    setLoading(false);
  }

  async function loadEpisodes(seasonId: string) {
    if (!seasonId) {
      setEpisodes([]);
      return;
    }

    const { data, error } = await supabase
      .from("series_episodes")
      .select("*")
      .eq("season_id", seasonId)
      .order("episode_number");

    if (error) {
      setMessage("Episode error: " + error.message);
    } else {
      setEpisodes((data || []) as Episode[]);
    }
  }

  useEffect(() => {
    loadSeasons();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSeries]);

  useEffect(() => {
    loadEpisodes(selectedSeason);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSeason]);

  function resetSeason() {
    setSeasonNumber("");
    setSeasonTitle("");
    setSeasonYear("");
    setEditingSeason(null);
  }

  function resetEpisode() {
    setEpisodeNumber("");
    setEpisodeTitle("");
    setDescription("");
    setThumbnail("");
    setTrailer("");
    setRuntime("");
    setReleaseDate("");
    setEditingEpisode(null);
  }

  async function saveSeason(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    if (!selectedSeries) {
      setMessage("Please select a series first.");
      return;
    }

    const parsedSeasonNumber = Number(seasonNumber);
    const parsedSeasonYear = seasonYear ? Number(seasonYear) : null;

    if (!Number.isInteger(parsedSeasonNumber) || parsedSeasonNumber < 1) {
      setMessage("Season number must be a positive whole number.");
      return;
    }

    if (
      parsedSeasonYear !== null &&
      (!Number.isInteger(parsedSeasonYear) || parsedSeasonYear < 1888 || parsedSeasonYear > 2100)
    ) {
      setMessage("Season release year must be between 1888 and 2100.");
      return;
    }

    const payload = {
      content_id: selectedSeries,
      season_number: parsedSeasonNumber,
      title: seasonTitle.trim() || `Season ${parsedSeasonNumber}`,
      release_year: parsedSeasonYear,
      updated_at: new Date().toISOString(),
    };

    const result = editingSeason
      ? await supabase
          .from("series_seasons")
          .update(payload)
          .eq("id", editingSeason)
      : await supabase
          .from("series_seasons")
          .insert({ ...payload, status: "pending" });

    if (result.error) {
      setMessage("Error: " + result.error.message);
    } else {
      setMessage(editingSeason ? "Season updated!" : "Season added!");
      resetSeason();
      await loadSeasons();
    }
  }

  function editSeason(item: Season) {
    setSeasonNumber(String(item.season_number));
    setSeasonTitle(item.title || "");
    setSeasonYear(item.release_year?.toString() || "");
    setEditingSeason(item.id);
    setMessage("");
  }

  async function deleteSeason(id: string) {
    if (!window.confirm("Delete this season and all its episodes?")) return;

    const { error } = await supabase
      .from("series_seasons")
      .delete()
      .eq("id", id);

    if (error) {
      setMessage(error.message);
    } else {
      if (selectedSeason === id) {
        setSelectedSeason("");
        setEpisodes([]);
      }
      setMessage("Season deleted.");
      await loadSeasons();
    }
  }

  async function changeSeasonStatus(item: Season) {
    const status =
      item.status === "published" ? "pending" : "published";

    const { error } = await supabase
      .from("series_seasons")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", item.id);

    if (error) setMessage(error.message);
    else {
      setMessage("Season status updated.");
      await loadSeasons();
    }
  }

  async function saveEpisode(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    if (!selectedSeason) {
      setMessage("Please select a season first.");
      return;
    }

    const parsedEpisodeNumber = Number(episodeNumber);
    const trimmedEpisodeTitle = episodeTitle.trim();

    if (!Number.isInteger(parsedEpisodeNumber) || parsedEpisodeNumber < 1) {
      setMessage("Episode number must be a positive whole number.");
      return;
    }

    if (!trimmedEpisodeTitle) {
      setMessage("Please enter an episode title.");
      return;
    }

    if (!isValidHttpUrl(thumbnail) || !isValidHttpUrl(trailer)) {
      setMessage("Episode thumbnail and trailer links must use valid HTTP or HTTPS URLs.");
      return;
    }

    const payload = {
      season_id: selectedSeason,
      episode_number: parsedEpisodeNumber,
      title: trimmedEpisodeTitle,
      description: description || null,
      thumbnail_url: thumbnail || null,
      trailer_url: trailer || null,
      runtime: runtime || null,
      release_date: releaseDate || null,
      updated_at: new Date().toISOString(),
    };

    const result = editingEpisode
      ? await supabase
          .from("series_episodes")
          .update(payload)
          .eq("id", editingEpisode)
      : await supabase
          .from("series_episodes")
          .insert({ ...payload, status: "pending" });

    if (result.error) {
      setMessage("Error: " + result.error.message);
    } else {
      setMessage(editingEpisode ? "Episode updated!" : "Episode added!");
      resetEpisode();
      await loadEpisodes(selectedSeason);
    }
  }

  function editEpisode(item: Episode) {
    setEpisodeNumber(String(item.episode_number));
    setEpisodeTitle(item.title);
    setDescription(item.description || "");
    setThumbnail(item.thumbnail_url || "");
    setTrailer(item.trailer_url || "");
    setRuntime(item.runtime || "");
    setReleaseDate(item.release_date || "");
    setEditingEpisode(item.id);
    setMessage("");
  }

  async function deleteEpisode(id: string) {
    if (!window.confirm("Are you sure you want to delete this episode?")) {
      return;
    }

    const { error } = await supabase
      .from("series_episodes")
      .delete()
      .eq("id", id);

    if (error) {
      setMessage(error.message);
    } else {
      setMessage("Episode deleted.");
      await loadEpisodes(selectedSeason);
    }
  }

  async function changeEpisodeStatus(item: Episode) {
    const status =
      item.status === "published" ? "pending" : "published";

    const { error } = await supabase
      .from("series_episodes")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", item.id);

    if (error) setMessage(error.message);
    else {
      setMessage("Episode status updated.");
      await loadEpisodes(selectedSeason);
    }
  }

  return (
    <div className="space-y-6">
      {message && (
        <div className="rounded-lg border border-white/10 bg-white/10 p-4 text-sm">
          {message}
        </div>
      )}

      <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
        <h3 className="mb-3 text-lg font-bold">Select Series</h3>

        <select
          value={selectedSeries}
          onChange={(e) => {
            setSelectedSeries(e.target.value);
            setSelectedSeason("");
            setEpisodes([]);
            resetSeason();
            resetEpisode();
          }}
          className={inputClass}
        >
          <option value="">Choose a series</option>
          {series.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title}
            </option>
          ))}
        </select>

        {series.length === 0 && (
          <p className="mt-3 text-sm text-yellow-400">
            No series found. Add a Series first.
          </p>
        )}
      </div>

      {selectedSeries && (
        <>
          <form
            onSubmit={saveSeason}
            className="space-y-4 rounded-2xl border border-white/10 bg-white/5 p-5"
          >
            <h3 className="text-xl font-bold">
              {editingSeason ? "Edit Season" : "Add New Season"}
            </h3>

            <input
              required
              type="number"
              min="1"
              value={seasonNumber}
              onChange={(e) => setSeasonNumber(e.target.value)}
              placeholder="Season number (e.g. 1)"
              className={inputClass}
            />

            <input
              value={seasonTitle}
              onChange={(e) => setSeasonTitle(e.target.value)}
              placeholder="Season title (optional)"
              className={inputClass}
            />

            <input
              type="number"
              min="1888"
              max="2100"
              value={seasonYear}
              onChange={(e) => setSeasonYear(e.target.value)}
              placeholder="Release year (optional)"
              className={inputClass}
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                className="rounded-lg bg-red-600 px-5 py-3 font-bold hover:bg-red-700"
              >
                {editingSeason ? "Update Season" : "Save Season"}
              </button>

              {editingSeason && (
                <button
                  type="button"
                  onClick={resetSeason}
                  className="rounded-lg bg-white/10 px-5 py-3"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="space-y-3">
            <h3 className="text-xl font-bold">Seasons</h3>

            {loading ? (
              <p className="text-gray-400">Loading seasons...</p>
            ) : seasons.length === 0 ? (
              <p className="text-gray-400">No seasons added yet.</p>
            ) : (
              seasons.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 p-4"
                >
                  <button
                    onClick={() => setSelectedSeason(item.id)}
                    className={`text-left font-bold ${
                      selectedSeason === item.id ? "text-red-400" : ""
                    }`}
                  >
                    {item.title || `Season ${item.season_number}`}
                    <span className="ml-2 text-xs text-gray-400">
                      ({item.status})
                    </span>
                  </button>

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => changeSeasonStatus(item)}
                      className="rounded-lg bg-green-700 px-3 py-2 text-sm"
                    >
                      {item.status === "published" ? "Unpublish" : "Publish"}
                    </button>

                    <button
                      onClick={() => editSeason(item)}
                      className="rounded-lg bg-blue-700 px-3 py-2 text-sm"
                    >
                      Edit
                    </button>

                    <button
                      onClick={() => deleteSeason(item.id)}
                      className="rounded-lg bg-red-700 px-3 py-2 text-sm"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}

      {selectedSeason && (
        <>
          <form
            onSubmit={saveEpisode}
            className="space-y-4 rounded-2xl border border-white/10 bg-white/5 p-5"
          >
            <h3 className="text-xl font-bold">
              {editingEpisode ? "Edit Episode" : "Add New Episode"}
            </h3>

            <input
              required
              type="number"
              min="1"
              value={episodeNumber}
              onChange={(e) => setEpisodeNumber(e.target.value)}
              placeholder="Episode number"
              className={inputClass}
            />

            <input
              required
              value={episodeTitle}
              onChange={(e) => setEpisodeTitle(e.target.value)}
              placeholder="Episode title"
              className={inputClass}
            />

            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Episode description"
              className={inputClass}
            />

            <input
              type="url"
              value={thumbnail}
              onChange={(e) => setThumbnail(e.target.value)}
              placeholder="Episode thumbnail URL"
              className={inputClass}
            />

            <input
              type="url"
              value={trailer}
              onChange={(e) => setTrailer(e.target.value)}
              placeholder="Episode trailer URL"
              className={inputClass}
            />

            <input
              value={runtime}
              onChange={(e) => setRuntime(e.target.value)}
              placeholder="Runtime (e.g. 45m)"
              className={inputClass}
            />

            <input
              type="date"
              value={releaseDate}
              onChange={(e) => setReleaseDate(e.target.value)}
              className={inputClass}
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                className="rounded-lg bg-red-600 px-5 py-3 font-bold hover:bg-red-700"
              >
                {editingEpisode ? "Update Episode" : "Save Episode"}
              </button>

              {editingEpisode && (
                <button
                  type="button"
                  onClick={resetEpisode}
                  className="rounded-lg bg-white/10 px-5 py-3"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="space-y-3">
            <h3 className="text-xl font-bold">Episodes</h3>

            {episodes.length === 0 ? (
              <p className="text-gray-400">No episodes added yet.</p>
            ) : (
              episodes.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 rounded-xl border border-white/10 bg-white/5 p-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <h4 className="font-bold">
                      Episode {item.episode_number}: {item.title}
                    </h4>
                    <p className="mt-1 text-xs text-gray-400">
                      Status: {item.status}
                      {item.runtime ? ` · ${item.runtime}` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => changeEpisodeStatus(item)}
                      className="rounded-lg bg-green-700 px-3 py-2 text-sm"
                    >
                      {item.status === "published" ? "Unpublish" : "Publish"}
                    </button>

                    <button
                      onClick={() => editEpisode(item)}
                      className="rounded-lg bg-blue-700 px-3 py-2 text-sm"
                    >
                      Edit
                    </button>

                    <button
                      onClick={() => deleteEpisode(item.id)}
                      className="rounded-lg bg-red-700 px-3 py-2 text-sm"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}
