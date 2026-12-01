"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { apiRequest, jsonBody } from "@/lib/client-api";
import { useApiResource } from "@/components/useApiResource";
type Photo = { id: string; workoutId: string; title: string; date: string };
export default function PhotoGallery({ photos, workouts, owner }: { photos: Photo[]; workouts: { id: string; title: string; date: string }[]; owner: boolean }) {
  const router = useRouter(); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [message, setMessage] = useState("");
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; const fields = new FormData(form); const file = fields.get("photo"); const workoutId = String(fields.get("workoutId")); setError(""); setMessage("");
    if (!(file instanceof File) || !['image/jpeg','image/png','image/webp'].includes(file.type) || !file.size || file.size > 10 * 1024 * 1024) { setError("Choose a JPEG, PNG or WebP image up to 10 MB."); return; }
    setBusy(true);
    try { const body = new FormData(); body.set("photo", file); await apiRequest(`/api/workouts/${workoutId}/photos`, { method: "POST", body }); setMessage("Photo saved to your workout.");
      if (fields.get("share")) { try { await apiRequest("/api/posts", jsonBody({ workoutId, caption: String(fields.get("caption") ?? "") })); setMessage("Photo saved and workout shared."); } catch { setError("Your photo was saved, but sharing failed. You can share it from Create Post."); } }
      form.reset(); router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Upload failed."); } finally { setBusy(false); }
  }
  return <div className="space-y-6">{owner && (workouts.length ? <form onSubmit={upload} className="ui-card space-y-4"><h2 className="text-lg font-bold">Add a workout photo</h2><label className="block text-sm">Completed workout<select name="workoutId" required className="ui-input mt-2">{workouts.map(workout => <option value={workout.id} key={workout.id}>{workout.title} · {workout.date.slice(0,10)}</option>)}</select></label><label className="block text-sm">Photo<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" required className="ui-input mt-2" /></label><label className="flex items-center gap-3 text-sm"><input name="share" type="checkbox" className="size-4 accent-cyan-300" />Also share this workout with my circle</label><label className="block text-sm">Caption if sharing<textarea name="caption" maxLength={2000} className="ui-input mt-2" rows={2} /></label><button disabled={busy} className="ui-button">{busy ? "Uploading…" : "Save photo"}</button><p className="text-xs text-zinc-500">Photos stay attached to their workout. JPEG, PNG or WebP, up to 10 MB.</p></form> : <p className="ui-card text-sm text-zinc-400">Complete a workout to add a photo. <Link href="/workouts" className="ui-link">Log a workout</Link></p>)}{error && <p role="alert" className="text-sm text-red-300">{error}</p>}{message && <p role="status" className="text-sm text-cyan-300">{message}</p>}
    <div className="grid gap-4 sm:grid-cols-2">{photos.map(photo => <PhotoTile key={photo.id} photo={photo} owner={owner} />)}</div>{!photos.length && <p className="ui-card text-sm text-zinc-500">No photos yet. Every journey starts somewhere.</p>}</div>;
}
function PhotoTile({ photo, owner }: { photo: Photo; owner: boolean }) {
  const { data, error, loading, reload } = useApiResource<{ url: string }>(`/api/photos/${photo.id}`); const [broken, setBroken] = useState(false); const [busy, setBusy] = useState(false); const [deleteError, setDeleteError] = useState(""); const router = useRouter();
  async function remove() { if (!window.confirm("Delete this photo? The workout will remain.")) return; setBusy(true); try { await apiRequest(`/api/photos/${photo.id}`, { method: "DELETE" }); router.refresh(); } catch (err) { setDeleteError(err instanceof Error ? err.message : "Unable to delete."); } finally { setBusy(false); } }
  return <figure className="ui-card !p-3">{data && !broken ? <Image src={data.url} alt={`${photo.title} progress photo`} width={600} height={600} unoptimized onError={() => setBroken(true)} className="aspect-square w-full rounded-xl object-cover" /> : <div className="flex aspect-square flex-col items-center justify-center gap-3 rounded-xl bg-white/5 p-4 text-center text-xs text-zinc-500"><p>{loading ? "Loading photo…" : error || "Photo unavailable."}</p>{!loading && <button className="ui-link" onClick={() => { setBroken(false); reload(); }}>Retry</button>}</div>}<figcaption className="mt-3 flex flex-wrap items-center justify-between gap-2"><div className="min-w-0 break-words"><Link href={`/workouts/${photo.workoutId}`} className="ui-link text-sm">{photo.title}</Link><p className="mt-1 text-xs text-zinc-500">{photo.date.slice(0,10)}</p></div>{owner && <button disabled={busy} onClick={() => void remove()} className="min-h-11 px-2 text-xs text-red-300">Delete</button>}</figcaption>{deleteError && <p role="alert" className="text-xs text-red-300">{deleteError}</p>}</figure>;
}
