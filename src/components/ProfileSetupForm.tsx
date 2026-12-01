"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { apiRequest, jsonBody } from "@/lib/client-api";
export default function ProfileSetupForm({ displayName, bio, privacy }: { displayName: string | null; bio: string | null; privacy: string }) {
  const [busy,setBusy] = useState(false); const [error,setError] = useState(""); const router = useRouter();
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const fields = new FormData(event.currentTarget); const file = fields.get("profileImage");
    setError("");
    if (file instanceof File && file.size && (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 10*1024*1024)) { setError("Choose a JPEG, PNG or WebP photo up to 10 MB."); return; }
    setBusy(true);
    try { await apiRequest("/api/users/me", jsonBody({ displayName: fields.get("displayName"), bio: fields.get("bio"), privacy: fields.get("privacy") }, "PATCH")); if (file instanceof File && file.size) { const body = new FormData(); body.set("profileImage",file); await apiRequest("/api/users/me/profile-image", { method: "POST", body }); } router.replace("/dashboard"); router.refresh(); }
    catch (err) { setError(err instanceof Error ? err.message : "Unable to finish setup."); setBusy(false); }
  }
  return <form onSubmit={save} className="ui-card max-w-xl space-y-5"><p className="text-sm leading-6 text-zinc-400">A few details help your friends recognize you. Everything here is optional and can be edited later.</p><label className="block text-sm">Display name<input name="displayName" autoComplete="nickname" defaultValue={displayName ?? ""} maxLength={80} className="ui-input mt-2" /></label><label className="block text-sm">A little about you<textarea name="bio" defaultValue={bio ?? ""} maxLength={160} rows={3} placeholder="What are you working toward?" className="ui-input mt-2" /></label><label className="block text-sm">Profile photo<input name="profileImage" type="file" accept="image/jpeg,image/png,image/webp" className="ui-input mt-2" /></label><label className="block text-sm">Profile visibility<select name="privacy" defaultValue={privacy} className="ui-input mt-2"><option value="PUBLIC">Public</option><option value="FRIENDS">Friends</option><option value="PRIVATE">Private</option></select></label>{error && <p role="alert" className="text-sm text-red-300">{error}</p>}<div className="flex flex-wrap gap-3"><button disabled={busy} className="ui-button">{busy ? "Saving…" : "Save and enter The Arena"}</button><Link href="/dashboard" className="ui-secondary">Skip for now</Link></div></form>;
}
