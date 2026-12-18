"use client";

export default function PlayerDemo() {
  return (
    <main className="min-h-screen bg-[#080b14] px-4 py-8 text-white sm:px-8">
      <div className="mx-auto max-w-5xl">
        <a href="/" className="text-sm font-semibold text-red-300">← CINEMORA Home</a>
        <p className="mt-6 text-xs font-bold tracking-widest text-red-400">PLAYER DEMO</p>
        <h1 className="mt-2 text-3xl font-black">CINEMORA External Video Player</h1>
        <p className="mt-2 text-sm text-gray-400">Sample playback test using a public sample video. This is a player demonstration, not a MovieLinkBD or MovieBox stream.</p>
        <div className="mt-6 overflow-hidden rounded-2xl border border-white/10 bg-black">
          <video className="aspect-video w-full" controls playsInline preload="metadata">
            <source src="https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4" type="video/mp4" />
            Your browser does not support HTML video.
          </video>
        </div>
        <p className="mt-3 text-xs text-gray-500">Big Buck Bunny sample clip · externally hosted · playback subject to source availability.</p>
      </div>
    </main>
  );
}
