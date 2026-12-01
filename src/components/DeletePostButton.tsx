"use client";
import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { apiRequest } from "@/lib/client-api";
export default function DeletePostButton({ postId, onDeleted }: { postId: string; onDeleted?: () => void }) {
  const [busy,setBusy] = useState(false); const [error,setError] = useState(""); const router = useRouter(); const pathname = usePathname();
  async function remove() { if (!window.confirm("Delete this post? Its workout and photos will stay saved.")) return; setBusy(true); try { await apiRequest(`/api/posts/${postId}`, { method: "DELETE" }); onDeleted?.(); if (pathname.startsWith("/posts/")) router.replace("/dashboard"); router.refresh(); } catch (err) { setError(err instanceof Error ? err.message : "Unable to delete post."); setBusy(false); } }
  return <div><button disabled={busy} onClick={() => void remove()} className="min-h-11 px-2 text-xs text-zinc-500 hover:text-red-300">{busy ? "Deleting…" : "Delete post"}</button>{error && <p role="alert" className="text-xs text-red-300">{error}</p>}</div>;
}
