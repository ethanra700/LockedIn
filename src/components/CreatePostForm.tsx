"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { useApiResource } from "@/components/useApiResource";
import { apiRequest, jsonBody } from "@/lib/client-api";
export default function CreatePostForm({ initialWorkout = "" }: { initialWorkout?: string }) {
  const { data, error, loading, reload } = useApiResource<{ workouts: { id: string; title: string; completedAt: string | null }[] }>("/api/workouts");
  const [workoutId, setWorkoutId] = useState(initialWorkout); const [caption, setCaption] = useState(""); const [busy, setBusy] = useState(false); const [failure, setFailure] = useState(""); const uploaded = useRef<{ workout: string; file: File } | null>(null); const router = useRouter();
  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const file = new FormData(event.currentTarget).get("photo"); setFailure("");
    if (file instanceof File && file.size && (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024)) { setFailure("Use a JPEG, PNG or WebP image up to 10 MB."); return; }
    setBusy(true);
    try {
      if (file instanceof File && file.size && workoutId && !(uploaded.current?.workout === workoutId && uploaded.current.file.name === file.name && uploaded.current.file.lastModified === file.lastModified)) { const body = new FormData(); body.set("photo",file); await apiRequest(`/api/workouts/${workoutId}/photos`, { method: "POST", body }); uploaded.current = { workout: workoutId, file }; }
      await apiRequest("/api/posts", jsonBody({ caption, ...(workoutId ? { workoutId } : {}) })); router.push("/dashboard"); router.refresh();
    } catch (err) { setFailure(err instanceof Error ? err.message : "Unable to publish."); setBusy(false); }
  }
  return <form onSubmit={publish} className="ui-card max-w-2xl space-y-5"><label className="block text-sm font-bold">What’s your update?<textarea name="caption" value={caption} onChange={event => setCaption(event.target.value)} maxLength={2000} required={!workoutId} rows={5} className="ui-input mt-3" placeholder="A small win. A big milestone. Share the work." /></label><p className="text-right text-xs text-zinc-500">{caption.length} / 2,000</p><label className="block text-sm font-semibold">Attach a completed workout<select value={workoutId} disabled={loading || busy} onChange={event => setWorkoutId(event.target.value)} className="ui-input mt-2"><option value="">No workout attached</option>{data?.workouts.filter(workout => workout.completedAt).map(workout => <option key={workout.id} value={workout.id}>{workout.title} · {workout.completedAt!.slice(0,10)}</option>)}</select></label>{loading && <p role="status" className="text-xs text-zinc-500">Loading workouts…</p>}{error && <p role="alert" className="text-xs text-red-300">{error}<button type="button" onClick={reload} className="ml-2 underline">Retry</button></p>}{workoutId && <label className="block text-sm">Optional workout photo<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" className="ui-input mt-2" /><span className="mt-2 block text-xs text-zinc-500">Photos attach to this workout and may also appear on existing posts sharing it.</span></label>}<p className="text-xs text-zinc-500">Shared with your accepted friends. Logging a workout alone does not publish it.</p>{failure && <p role="alert" className="text-sm text-red-300">{failure}</p>}<div className="flex flex-wrap gap-3"><button disabled={busy || (!caption.trim() && !workoutId)} className="ui-button">{busy ? "Publishing…" : "Publish post"}</button><Link href="/dashboard" className="ui-secondary">Cancel</Link></div></form>;
}
