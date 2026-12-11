
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase/client";

export default function AdminLogin() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const supabase = createClient();

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setError("Email অথবা Password সঠিক নয়।");
      setLoading(false);
      return;
    }

    const { data: isAdmin, error: adminError } =
      await supabase.rpc("is_cinemora_admin");

    if (adminError || !isAdmin) {
      await supabase.auth.signOut();
      setError("তোমার Admin Access নেই।");
      setLoading(false);
      return;
    }

    router.replace("/admin");
    router.refresh();
  }

  return (
    <main className="min-h-screen bg-black flex items-center justify-center p-6">
      <form
        onSubmit={handleLogin}
        className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-8"
      >
        <h1 className="text-3xl font-bold text-white text-center">
          CINEMORA
        </h1>

        <p className="text-zinc-400 text-center mt-2 mb-8">
          Admin Login
        </p>

        <label className="text-white text-sm">Email</label>
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full mt-2 mb-5 p-3 rounded-lg bg-zinc-800 text-white border border-zinc-700 outline-none"
          placeholder="Admin email"
        />

        <label className="text-white text-sm">Password</label>
        <input
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full mt-2 mb-5 p-3 rounded-lg bg-zinc-800 text-white border border-zinc-700 outline-none"
          placeholder="Password"
        />

        {error && (
          <p className="text-red-400 text-sm mb-4">{error}</p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold p-3 rounded-lg"
        >
          {loading ? "Signing in..." : "LOGIN"}
        </button>
      </form>
    </main>
  );
}
