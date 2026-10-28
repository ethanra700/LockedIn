"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function SignOutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signOut() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error();
      router.replace("/login");
      router.refresh();
    } catch {
      setError("Could not log out. Try again.");
      setBusy(false);
    }
  }

  return <div><button onClick={signOut} disabled={busy} className="rounded-sm px-3 py-2 text-xs font-bold uppercase tracking-wider text-zinc-400 hover:text-cyan-300 focus-visible:outline-2 focus-visible:outline-cyan-300 disabled:opacity-50">{busy ? "Logging out…" : "Log out"}</button>{error && <p role="alert" className="text-xs text-red-300">{error}</p>}</div>;
}
