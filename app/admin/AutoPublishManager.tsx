"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "../lib/supabase/client";

type Settings = {
  auto_publish_enabled: boolean;
  auto_publish_min_confidence: number;
  updated_at: string;
};

type AuditEvent = {
  id: string;
  content_id: string | null;
  event_type: string;
  confidence: number;
  threshold: number;
  reason: string;
  created_at: string;
  contents?: { title: string } | null;
};

const panel = "rounded-xl border border-white/10 bg-white/5 p-5";
const button = "rounded-lg px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";

export default function AutoPublishManager() {
  const supabase = useMemo(() => createClient(), []);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [threshold, setThreshold] = useState("90");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(false);
    const [settingsResult, auditResult] = await Promise.all([
      supabase
        .from("cinemora_settings")
        .select("auto_publish_enabled, auto_publish_min_confidence, updated_at")
        .eq("setting_key", "global")
        .single(),
      supabase
        .from("content_publish_audit")
        .select("id, content_id, event_type, confidence, threshold, reason, created_at, contents(title)")
        .order("created_at", { ascending: false })
        .limit(20),
    ]);
    const { data, error: readError } = settingsResult;
    if (auditResult.error) {
      setAuditEvents([]);
    } else {
      const events = (auditResult.data || []).map((item: any) => ({
        ...item,
        contents: Array.isArray(item.contents) ? item.contents[0] || null : item.contents || null,
      }));
      setAuditEvents(events as AuditEvent[]);
    }

    if (readError || !data) {
      setSettings(null);
      setError(true);
      setMessage(readError?.message || "Auto-Publish settings are unavailable.");
    } else {
      setSettings(data as Settings);
      setThreshold(String(data.auto_publish_min_confidence));
      setMessage(auditResult.error ? "Settings loaded, but the activity log could not be read." : "");
      setError(!!auditResult.error);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  async function save(patch: Partial<Pick<Settings, "auto_publish_enabled" | "auto_publish_min_confidence">>) {
    setSaving(true);
    setMessage("");
    setError(false);

    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      setError(true);
      setMessage("Your admin session has expired. Sign in again.");
      setSaving(false);
      return;
    }

    const { data, error: updateError } = await supabase
      .from("cinemora_settings")
      .update({ ...patch, updated_by: userData.user.id, updated_at: new Date().toISOString() })
      .eq("setting_key", "global")
      .select("auto_publish_enabled, auto_publish_min_confidence, updated_at")
      .single();

    if (updateError || !data) {
      setError(true);
      setMessage(updateError?.message || "Could not save Auto-Publish settings.");
    } else {
      setSettings(data as Settings);
      setThreshold(String(data.auto_publish_min_confidence));
      setMessage("Auto-Publish settings saved.");
    }
    setSaving(false);
  }

  async function saveThreshold() {
    const value = Number(threshold);
    if (!Number.isFinite(value) || value < 90 || value > 100) {
      setError(true);
      setMessage("Confidence threshold must be between 90 and 100.");
      return;
    }
    await save({ auto_publish_min_confidence: value });
  }

  return (
    <div className="space-y-5">
      <section className={panel}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold">Automatic Publishing</h3>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-gray-400">
              Let CINEMORA publish only verified catalog records that pass the confidence, metadata, and artwork-license checks.
            </p>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${settings?.auto_publish_enabled ? "bg-green-500/15 text-green-300" : "bg-white/10 text-gray-300"}`}>
            {loading ? "Loading" : settings?.auto_publish_enabled ? "ON" : "OFF"}
          </span>
        </div>

        {loading ? (
          <p className="mt-6 text-sm text-gray-400">Loading secure settings...</p>
        ) : error && !settings ? (
          <p role="alert" className="mt-5 text-sm text-red-300">{message}</p>
        ) : settings ? (
          <>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-black/20 p-4">
              <div>
                <p className="font-semibold">Auto-Publish control</p>
                <p className="mt-1 text-xs text-gray-400">OFF keeps every new record in manual review.</p>
              </div>
              <button
                type="button"
                aria-pressed={settings.auto_publish_enabled}
                onClick={() => void save({ auto_publish_enabled: !settings.auto_publish_enabled })}
                disabled={saving}
                className={`${button} ${settings.auto_publish_enabled ? "bg-green-700 hover:bg-green-600" : "bg-red-600 hover:bg-red-700"}`}
              >
                {saving ? "Saving..." : settings.auto_publish_enabled ? "Turn OFF" : "Turn ON"}
              </button>
            </div>

            <div className="mt-5 rounded-xl border border-white/10 bg-black/20 p-4">
              <label htmlFor="auto-publish-confidence" className="block font-semibold">
                Minimum confidence score
              </label>
              <p className="mt-1 text-xs text-gray-400">Allowed range: 90–100. Higher values are stricter.</p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <input
                  id="auto-publish-confidence"
                  type="number"
                  min="90"
                  max="100"
                  step="1"
                  value={threshold}
                  onChange={(event) => setThreshold(event.target.value)}
                  className="w-28 rounded-lg border border-white/10 bg-black/40 p-3"
                  disabled={saving}
                />
                <button type="button" onClick={() => void saveThreshold()} disabled={saving || Number(threshold) === settings.auto_publish_min_confidence} className={`${button} border border-white/15 hover:border-red-500`}>
                  Save threshold
                </button>
              </div>
            </div>
          </>
        ) : null}

        {message && settings && (
          <p role="status" className={`mt-4 text-sm ${error ? "text-red-300" : "text-gray-300"}`}>{message}</p>
        )}
      </section>

      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-bold">Recent Auto-Publish activity</h3>
          <button type="button" onClick={() => void loadSettings()} disabled={loading || saving} className="text-xs font-semibold text-red-300 underline underline-offset-4">Refresh log</button>
        </div>
        {loading ? (
          <p className="mt-4 text-sm text-gray-400">Loading activity...</p>
        ) : auditEvents.length === 0 ? (
          <p className="mt-4 text-sm text-gray-400">No automatic publications recorded. Manual approvals are not listed here.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {auditEvents.map((event) => (
              <article key={event.id} className="rounded-lg border border-white/10 bg-black/20 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold">{event.contents?.title || "Catalog title"}</p>
                  <span className="text-xs text-gray-400">{new Date(event.created_at).toLocaleString()}</span>
                </div>
                <p className="mt-1 text-xs text-gray-300">Confidence {event.confidence}% · Required {event.threshold}%</p>
                <p className="mt-2 text-xs leading-5 text-gray-500">{event.reason}</p>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className={panel}>
        <h3 className="font-bold text-red-300">Publishing safety rules</h3>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-gray-300">
          <li>Only records explicitly marked as verified catalog candidates are eligible.</li>
          <li>Confidence must meet the configured threshold (minimum 90%).</li>
          <li>Title, type, release year, story, original language, metadata source, license, and attribution must be complete.</li>
          <li>A primary poster must be approved and include its source page, creator, license URL, and attribution.</li>
          <li>RSS/news articles are never catalog candidates and cannot be auto-published.</li>
          <li>Manual unpublishing places that title on an automatic-publishing hold. Turning Auto-Publish OFF never removes already published titles.</li>
        </ul>
        <p className="mt-4 text-xs leading-5 text-gray-500">
          Any missing setting, metadata field, confidence score, or artwork approval causes the system to keep the title pending for manual review.
        </p>
      </section>
    </div>
  );
}
