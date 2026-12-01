"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import UserAvatar from "@/components/UserAvatar";
import { apiRequest, jsonBody } from "@/lib/client-api";

type User = { displayName: string | null; username: string; email: string; bio: string | null; privacy: string; profileImage: string | null };
export default function SettingsForm({ user }: { user: User }) {
  const router = useRouter();
  const [image, setImage] = useState(user.profileImage);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  async function save(event: FormEvent<HTMLFormElement>, passwordOnly = false) {
    event.preventDefault(); const form = event.currentTarget; const fields = new FormData(form); setError(""); setMessage("");
    if (passwordOnly && fields.get("password") !== fields.get("confirmPassword")) { setError("Passwords must match."); return; }
    setBusy(true);
    try {
      const body = passwordOnly ? { password: fields.get("password") } : { displayName: fields.get("displayName"), username: fields.get("username"), bio: fields.get("bio"), email: fields.get("email"), privacy: fields.get("privacy") };
      const data = await apiRequest<{ emailChangePending: boolean }>("/api/users/me", jsonBody(body, "PATCH"));
      if (passwordOnly) form.reset();
      setMessage(data.emailChangePending ? "Profile saved. Check your email to confirm the email change." : passwordOnly ? "Password updated." : "Profile saved."); router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to save."); } finally { setBusy(false); }
  }
  async function updateImage(file?: File, remove = false) {
    setError(""); setMessage("");
    if (file && (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024)) { setError("Choose a JPEG, PNG or WebP image under 10 MB."); return; }
    setBusy(true);
    try { const body = new FormData(); if (file) body.set("profileImage", file); const data = await apiRequest<{ user: User }>("/api/users/me/profile-image", { method: remove ? "DELETE" : "POST", ...(remove ? {} : { body }) }); setImage(data.user.profileImage); setMessage("Profile photo updated."); router.refresh(); }
    catch (err) { setError(err instanceof Error ? err.message : "Unable to update photo."); } finally { setBusy(false); }
  }
  return <div className="max-w-2xl space-y-6">
    {error && <p role="alert" className="ui-card text-sm text-red-300">{error}</p>}{message && <p role="status" className="ui-card text-sm text-cyan-300">{message}</p>}
    <section className="ui-card"><h2 className="mb-4 text-lg font-bold">Profile photo</h2><div className="flex flex-wrap items-center gap-4"><UserAvatar key={image} image={image} name={user.displayName || user.username} className="size-20" /><label className="ui-secondary cursor-pointer">Choose photo<input aria-label="Upload profile photo" className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={event => { const file = event.target.files?.[0]; if (file) void updateImage(file); event.target.value = ""; }} /></label>{image && <button disabled={busy} className="ui-secondary" onClick={() => void updateImage(undefined, true)}>Remove photo</button>}</div><p className="mt-3 text-xs text-zinc-500">JPEG, PNG or WebP. Up to 10 MB.</p></section>
    <form onSubmit={event => void save(event)} className="ui-card space-y-5"><h2 className="text-lg font-bold">Edit profile</h2><fieldset disabled={busy} className="space-y-4"><label className="block text-sm">Display name<input name="displayName" defaultValue={user.displayName ?? ""} maxLength={80} className="ui-input mt-2" autoComplete="nickname" /></label><label className="block text-sm">Username<input name="username" defaultValue={user.username} required minLength={3} maxLength={20} pattern="[a-z0-9_]+" className="ui-input mt-2" autoComplete="username" /></label><label className="block text-sm">Biography<textarea name="bio" defaultValue={user.bio ?? ""} maxLength={160} rows={3} className="ui-input mt-2" /></label><label className="block text-sm">Email<input name="email" type="email" autoComplete="email" defaultValue={user.email} required className="ui-input mt-2" /></label><label className="block text-sm">Profile visibility<select name="privacy" defaultValue={user.privacy} className="ui-input mt-2"><option value="PUBLIC">Public</option><option value="FRIENDS">Friends</option><option value="PRIVATE">Private</option></select></label><p className="text-xs leading-5 text-zinc-500">Your feed posts are shared with accepted friends. Public profile information can be viewed by other members.</p></fieldset><button disabled={busy} className="ui-button">{busy ? "Saving…" : "Save changes"}</button></form>
    <form onSubmit={event => void save(event, true)} className="ui-card space-y-4"><h2 className="text-lg font-bold">Change password</h2><label className="block text-sm">New password<input name="password" type="password" minLength={8} pattern=".*[^A-Za-z0-9].*" autoComplete="new-password" required className="ui-input mt-2" /></label><label className="block text-sm">Confirm new password<input name="confirmPassword" type="password" minLength={8} autoComplete="new-password" required className="ui-input mt-2" /></label><p className="text-xs text-zinc-500">At least 8 characters, including a symbol.</p><button disabled={busy} className="ui-secondary">Update password</button></form>
  </div>;
}
