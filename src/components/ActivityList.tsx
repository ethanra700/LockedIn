"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { apiRequest, jsonBody } from "@/lib/client-api";
export type ActivityItem = { id: string; title: string; detail: string; date: string; href?: string; friendRequestId?: string };

function AcceptFriendRequest({ requestId }: { requestId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function accept() {
    setBusy(true);
    setError("");
    try {
      await apiRequest(`/api/friends/requests/${encodeURIComponent(requestId)}`, jsonBody({ action: "accept" }, "PATCH"));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to accept the friend request.");
      setBusy(false);
    }
  }

  return <div>
    <button type="button" onClick={accept} disabled={busy} className="ui-button">
      {busy ? "Accepting…" : "Accept"}
    </button>
    {error && <p role="alert" className="mt-2 text-xs text-red-300">{error}</p>}
  </div>;
}
function subscribe(listener: () => void) { window.addEventListener("storage",listener); window.addEventListener("lockedin-activity-read",listener); return () => { window.removeEventListener("storage",listener); window.removeEventListener("lockedin-activity-read",listener); }; }
export default function ActivityList({ items, userId }: { items: ActivityItem[]; userId: string }) {
  const key = `lockedin:activity-read:${userId}`;
  const stored = useSyncExternalStore(subscribe, () => { try { return localStorage.getItem(key) ?? "[]"; } catch { return "[]"; } }, () => "[]");
  let read: string[] = []; try { const parsed: unknown = JSON.parse(stored); if (Array.isArray(parsed)) read = parsed.filter((id): id is string => typeof id === "string"); } catch {}
  const [unreadOnly,setUnreadOnly] = useState(false); const [error,setError] = useState("");
  function mark(ids: string[]) { try { localStorage.setItem(key,JSON.stringify([...new Set([...read,...ids])].slice(-1000))); window.dispatchEvent(new Event("lockedin-activity-read")); } catch { setError("Read status could not be saved on this device."); } }
  const visible = items.filter(item => !unreadOnly || !read.includes(item.id));
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap justify-between gap-3">
        <div className="flex gap-2">
          <button onClick={() => setUnreadOnly(false)} aria-pressed={!unreadOnly} className={!unreadOnly ? "ui-button" : "ui-secondary"}>All</button>
          <button onClick={() => setUnreadOnly(true)} aria-pressed={unreadOnly} className={unreadOnly ? "ui-button" : "ui-secondary"}>
            Unread ({items.filter(item => !read.includes(item.id)).length})
          </button>
        </div>
        <button onClick={() => mark(items.map(item => item.id))} className="ui-link text-sm">Mark all read</button>
      </div>
      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      {visible.length ? visible.map(item => (
        <article key={item.id} className={`ui-card flex flex-wrap items-start justify-between gap-3 ${!read.includes(item.id) ? "!border-cyan-400/25" : ""}`}>
          {item.href ? (
            <Link onClick={() => mark([item.id])} href={item.href} className="min-w-0 flex-1">
              <h2 className="break-words text-sm font-bold">{item.title}</h2>
              <p className="mt-2 break-words text-sm text-zinc-400">{item.detail}</p>
              <time dateTime={item.date} className="mt-3 block text-xs text-zinc-500">
                {new Date(item.date).toLocaleString("en-US", { timeZone: "UTC" })} UTC
              </time>
            </Link>
          ) : <h2 className="min-w-0 flex-1 break-words text-sm font-bold">{item.title}</h2>}
          <div className="flex flex-wrap items-start gap-2">
            {item.friendRequestId && <AcceptFriendRequest requestId={item.friendRequestId} />}
            {!read.includes(item.id) && (
              <button aria-label={`Mark ${item.title} as read`} onClick={() => mark([item.id])} className="min-h-11 shrink-0 px-2 text-xs text-cyan-300">Mark read</button>
            )}
          </div>
        </article>
      )) : <p className="ui-card text-center text-sm text-zinc-500">You’re all caught up. New interactions will appear here.</p>}
      <p className="text-xs text-zinc-500">Read status is saved on this device. Activity comes from your saved interactions.</p>
    </section>
  );
}
