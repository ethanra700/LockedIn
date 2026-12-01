"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import UserAvatar from "@/components/UserAvatar";
import { useApiResource } from "@/components/useApiResource";
import { apiRequest, jsonBody } from "@/lib/client-api";

export type SocialUser = { id: string; username: string; displayName: string | null; profileImage: string | null };
type Relationship = { id?: string; friendshipId?: string; user: SocialUser; createdAt: string };
export type FriendsData = { friends: Relationship[]; incomingRequests: Relationship[]; outgoingRequests: Relationship[]; blockedUsers: Relationship[] };

export function FriendAction({ user, onChange }: { user: SocialUser; onChange?: () => void }) {
  const { data, error, reload } = useApiResource<FriendsData>("/api/friends");
  return data ? <RelationshipActions user={user} data={data} onChange={() => { reload(); onChange?.(); }} /> : error ? <p role="alert" className="text-xs text-red-300">{error}<button onClick={reload} className="ml-2 underline">Retry</button></p> : <span role="status" className="text-xs text-zinc-500">Loading relationship…</span>;
}

function RelationshipActions({ user, data, onChange }: { user: SocialUser; data: FriendsData; onChange: () => void }) {
  const router = useRouter(); const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  const friend = data.friends.find(item => item.user.id === user.id);
  const incoming = data.incomingRequests.find(item => item.user.id === user.id);
  const outgoing = data.outgoingRequests.find(item => item.user.id === user.id);
  const blocked = data.blockedUsers.find(item => item.user.id === user.id);
  async function action(url: string, options: RequestInit, confirm?: string) {
    if (confirm && !window.confirm(confirm)) return;
    setBusy(true); setError("");
    try { await apiRequest(url, options); onChange(); router.refresh(); } catch (err) { setError(err instanceof Error ? err.message : "Unable to update relationship."); } finally { setBusy(false); }
  }
  return <div className="space-y-2"><div className="flex flex-wrap gap-2">
    {blocked ? <button disabled={busy} className="ui-secondary" onClick={() => void action(`/api/users/${encodeURIComponent(user.username)}/block`, { method: "DELETE" })}>Unblock</button>
      : friend ? <button disabled={busy} className="ui-secondary" onClick={() => void action(`/api/friends/${friend.friendshipId}`, { method: "DELETE" }, `Remove @${user.username} from your friends?`)}>Remove friend</button>
      : incoming ? <><button disabled={busy} className="ui-button" onClick={() => void action(`/api/friends/requests/${incoming.id}`, jsonBody({ action: "accept" }, "PATCH"))}>Accept</button><button disabled={busy} className="ui-secondary" onClick={() => void action(`/api/friends/requests/${incoming.id}`, jsonBody({ action: "decline" }, "PATCH"))}>Decline</button></>
      : outgoing ? <button disabled={busy} className="ui-secondary" onClick={() => void action(`/api/friends/requests/${outgoing.id}`, { method: "DELETE" })}>Cancel request</button>
      : <button disabled={busy} className="ui-button" onClick={() => void action("/api/friends", jsonBody({ username: user.username }))}>Add friend</button>}
    {!blocked && <button disabled={busy} className="min-h-11 px-2 text-xs text-zinc-500 hover:text-red-300" onClick={() => void action(`/api/users/${encodeURIComponent(user.username)}/block`, { method: "POST" }, `Block @${user.username}? Their posts will be hidden and your friendship removed.`)}>Block</button>}
  </div>{error && <p role="alert" className="text-xs text-red-300">{error}</p>}</div>;
}

export default function FriendsPanel({ search = false, initialTab = "friends" }: { search?: boolean; initialTab?: keyof FriendsData }) {
  const { data, loading, error, reload } = useApiResource<FriendsData>("/api/friends");
  const [query, setQuery] = useState(""); const [submitted, setSubmitted] = useState("");
  const results = useApiResource<{ users: SocialUser[] }>(`/api/users?query=${encodeURIComponent(submitted)}`);
  const [tab, setTab] = useState<keyof FriendsData>(initialTab);
  function searchUsers(event: FormEvent) { event.preventDefault(); setSubmitted(query.trim()); }
  function row(user: SocialUser) { return <div key={user.id} className="ui-card flex flex-wrap items-center justify-between gap-4"><Link href={`/profile/${encodeURIComponent(user.username)}`} className="flex min-w-0 items-center gap-3"><UserAvatar name={user.displayName || user.username} image={user.profileImage} /><div className="min-w-0"><p className="break-words font-bold">{user.displayName || user.username}</p><p className="break-all text-xs text-zinc-500">@{user.username}</p></div></Link>{data && <RelationshipActions user={user} data={data} onChange={reload} />}</div>; }
  return <div className="space-y-6">
    {search && <section><form onSubmit={searchUsers} className="flex gap-2"><label className="sr-only" htmlFor="user-search">Search by username or display name</label><input id="user-search" value={query} onChange={event => setQuery(event.target.value)} className="ui-input" placeholder="Find your people" minLength={2} maxLength={80} required /><button className="ui-button">Search</button></form>{submitted && <div className="mt-5 space-y-3"><h2 className="text-sm font-bold">Search results</h2>{results.loading ? <p role="status" className="text-sm text-zinc-500">Searching…</p> : results.error ? <p role="alert" className="text-sm text-red-300">{results.error}<button className="ml-3 underline" onClick={results.reload}>Retry</button></p> : results.data?.users.length ? results.data.users.map(row) : <p className="ui-card text-sm text-zinc-500">No matching members. Try another username or display name.</p>}</div>}</section>}
    {loading && <p role="status" className="text-zinc-400">Loading your circle…</p>}{error && <p role="alert" className="text-red-300">{error}<button onClick={reload} className="ml-3 underline">Retry</button></p>}
    {data && <section><nav aria-label="Friend lists" className="mb-5 flex flex-wrap gap-2">{([['friends','Friends'],['incomingRequests','Received'],['outgoingRequests','Sent'],['blockedUsers','Blocked']] as const).map(([value,label]) => <button key={value} aria-pressed={tab === value} onClick={() => setTab(value)} className={tab === value ? "ui-button" : "ui-secondary"}>{label} ({data[value].length})</button>)}</nav><div className="space-y-3">{data[tab].length ? data[tab].map(item => row(item.user)) : <p className="ui-card text-sm text-zinc-500">{tab === "friends" ? "Your circle starts here. Search for someone you know to send a request." : "Nothing here right now."}</p>}</div></section>}
  </div>;
}
