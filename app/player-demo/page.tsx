"use client";

import { useState } from "react";

const SOURCES = [
  {
    label: "Big Buck Bunny",
    url: "https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
  },
  {
    label: "MDN Flower sample",
    url: "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
  },
];

export default function PlayerDemo() {
  const [sourceIndex, setSourceIndex] = useState(0);
  const [status, setStatus] = useState("Ready to test");
  const [error, setError] = useState("");

  const source = SOURCES[sourceIndex];

  function handleError() {
    if (sourceIndex < SOURCES.length - 1) {
      setStatus("First source failed. Trying the backup source…");
      setError("");
      setSourceIndex((current) => current + 1);
      return;
    }

    setStatus("Playback unavailable");
    setError("Both sample sources failed. Your browser or network may be blocking the video, or the sources may be unavailable.");
  }

  return (
    <main className="min-h-screen bg-[#080b14] px-4 py-8 text-white sm:px-8">
      <div className="mx-auto max-w-5xl">
        <a href="/" className="text-sm font-semibold text-red-300">← CINEMORA Home</a>
        <p className="mt-6 text-xs font-bold tracking-widest text-red-400">PLAYER DEMO</p>
        <h1 className="mt-2 text-3xl font-black">CINEMORA External Video Player</h1>
        <p className="mt-2 text-sm text-gray-400">
          Testing two public sample videos with automatic fallback. This is a player demonstration, not a MovieLinkBD or MovieBox stream.
        </p>

        <div className="mt-6 overflow-hidden rounded-2xl border border-white/10 bg-black">
          <video
            key={source.url}
            className="aspect-video w-full"
            controls
            playsInline
            preload="metadata"
            onLoadStart={() => {
              setStatus("Loading video…");
              setError("");
            }}
            onCanPlay={() => setStatus("Video ready — press Play")}
            onPlaying={() => setStatus("Playing")}
            onWaiting={() => setStatus("Buffering…")}
            onEnded={() => setStatus("Playback finished")}
            onError={handleError}
          >
            <source src={source.url} type="video/mp4" />
            Your browser does not support HTML video.
          </video>
        </div>

        <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.04] p-4">
          <p className="text-sm font-semibold">Current source: {source.label}</p>
          <p className="mt-1 text-xs text-gray-400">Player status: {status}</p>
          {error && <p role="alert" className="mt-2 text-sm text-red-300">{error}</p>}
          <div className="mt-3 flex flex-wrap gap-3 text-sm">
            <a className="font-semibold text-red-300 underline" href={source.url} target="_blank" rel="noreferrer">
              Open video directly
            </a>
            {sourceIndex > 0 && (
              <button
                type="button"
                className="font-semibold text-gray-300 underline"
                onClick={() => {
                  setSourceIndex(0);
                  setError("");
                  setStatus("Trying first source…");
                }}
              >
                Retry first source
              </button>
            )}
          </div>
        </div>
        <p className="mt-3 text-xs text-gray-500">
          If both sources fail, this can indicate a browser, network, or provider restriction. A working player interface alone does not guarantee that every external stream can be played.
        </p>
      </div>
    </main>
  );
}
