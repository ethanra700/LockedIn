"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiRequest } from "@/lib/client-api";
import { useApiResource } from "@/components/useApiResource";
import { formatRecordType } from "@/lib/pr-rules";

type Workout = {
  id: string;
  title: string;
  startedAt: string;
  completedAt: string | null;
  exercises: { id: string; exerciseId: string; exercise: { id: string; name: string } }[];
  sets: { id: string; exerciseId: string; setNumber: number; reps: number; weight: number | null }[];
  personalRecords: PRItem[];
};

type PRItem = {
  id: string;
  recordType: string;
  value: number;
  reps: number | null;
  weight: number | null;
  exercise: { name: string };
};

export default function WorkoutTracker() {
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [title, setTitle] = useState("");
  const [workoutDate, setWorkoutDate] = useState("");
  const [exerciseName, setExerciseName] = useState("");
  const [setInputs, setSetInputs] = useState<Record<string, { reps: string; weight: string }>>({});
  const [newPRs, setNewPRs] = useState<PRItem[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [completedId, setCompletedId] = useState("");
  const [selectedActive, setSelectedActive] = useState("");
  const library = useApiResource<{ exercises: { id: string; name: string }[] }>("/api/exercises");

  // load workouts on mount
  const loadWorkouts = useCallback((signal?: AbortSignal) => {
    return apiRequest<{ workouts: Workout[] }>("/api/workouts", { signal })
      .then((data) => {
        if (!signal?.aborted) { setWorkouts(data.workouts ?? []); setLoading(false); setError(""); }
      })
      .catch((err) => {
        if (!signal?.aborted) { setLoading(false); setError(err instanceof Error ? err.message : "Error loading workouts."); }
      });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadWorkouts(controller.signal);
    return () => controller.abort();
  }, [loadWorkouts]);

  const activeWorkouts = workouts.filter(workout => !workout.completedAt);
  const active = activeWorkouts.find(workout => workout.id === selectedActive) ?? activeWorkouts[0] ?? null;
  const completed = workouts.filter((w) => Boolean(w.completedAt));

  async function postJson(url: string, body: unknown, method = "POST") {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "Request failed.");
      await loadWorkouts();
      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  // workout session actions
  async function startWorkout(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setNewPRs([]);
    const data = await postJson("/api/workouts", { title: title.trim(), ...(workoutDate ? { startedAt: new Date(workoutDate).toISOString() } : {}) });
    if (data) { setTitle(""); setCompletedId(""); }
  }

  async function addExercise(e: FormEvent) {
    e.preventDefault();
    if (!active || !exerciseName.trim()) return;
    const data = await postJson(`/api/workouts/${active.id}/exercises`, {
      name: exerciseName.trim(),
    });
    if (data) setExerciseName("");
  }

  async function logSet(e: FormEvent, exerciseId: string) {
    e.preventDefault();
    if (!active) return;
    const input = setInputs[exerciseId] ?? { reps: "", weight: "" };
    const data = await postJson(`/api/workouts/${active.id}/sets`, {
      exerciseId,
      reps: Number(input.reps),
      weight: input.weight.trim() === "" ? null : Number(input.weight),
    });
    if (data) {
      setSetInputs((prev) => ({ ...prev, [exerciseId]: { reps: "", weight: input.weight } }));
    }
  }

  async function completeWorkout() {
    if (!active) return;
    const data = await postJson(`/api/workouts/${active.id}/complete`, {});
    if (data) { setNewPRs(data.newPersonalRecords ?? []); setCompletedId(data.workout.id); }
  }

  return (
    <div className="space-y-6">
      {loading && <p role="status" className="text-sm text-zinc-400">Loading your workouts…</p>}
      {activeWorkouts.length > 1 && <label className="block text-sm">Resume a session<select value={active?.id} onChange={event => setSelectedActive(event.target.value)} className="ui-input mt-2">{activeWorkouts.map(workout => <option key={workout.id} value={workout.id}>{workout.title}</option>)}</select></label>}
      {completedId && <div role="status" className="ui-card"><h2 className="font-bold text-cyan-300">Workout saved privately.</h2><p className="mt-2 text-sm text-zinc-400">Nice work. Share it with your circle whenever you’re ready.</p><div className="mt-4 flex flex-wrap gap-3"><Link href={`/create?workoutId=${completedId}`} className="ui-button">Share workout</Link><Link href={`/workouts/${completedId}`} className="ui-secondary">View details</Link></div></div>}
      {error && <p role="alert" className="rounded-xl border border-red-400/20 bg-red-950/20 p-3 text-sm text-red-300">{error}<button onClick={() => void loadWorkouts()} className="ml-3 underline">Retry</button></p>}

      {/* newly hit PRs after finishing */}
      {newPRs.length > 0 && (
        <div className="rounded-2xl border border-[#00c8ff]/30 bg-[#00c8ff]/10 p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-[#40edff]">New PRs Detected</p>
            <Link href="/prs" className="text-xs font-bold text-[#00c8ff]">View PR History →</Link>
          </div>
          <ul className="mt-2 space-y-1 text-sm">
            {newPRs.map((pr) => (
              <li key={pr.id}>
                <span className="font-bold">{pr.exercise.name}</span> — {formatRecordType(pr.recordType)}:{" "}
                <span className="text-[#40edff]">{pr.value}{pr.recordType === "MAX_REPS" ? " reps" : " lbs"}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* active workout or start a new one */}
      {!loading && (active ? (
        <section className="space-y-4 rounded-2xl border border-[#00c8ff]/30 bg-[#111111] p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#00c8ff]">Active Session</p>
              <h2 className="break-words text-xl font-black">{active.title}</h2>
            </div>
            <button
              type="button"
              onClick={completeWorkout}
              disabled={busy || active.sets.length === 0}
              className="rounded-full bg-[#00c8ff] px-4 py-2 text-xs font-extrabold uppercase text-black disabled:opacity-40"
            >
              Complete Workout
            </button>
          </div>

          <Link href={`/workouts/${active.id}`} className="ui-link inline-block text-sm">Edit session and sets</Link>
          <form onSubmit={addExercise} className="flex gap-2">
            <input
              aria-label="Exercise name"
              list="exercise-library"
              value={exerciseName}
              onChange={(e) => setExerciseName(e.target.value)}
              placeholder="Add exercise (e.g. Bench Press)"
              className="min-w-0 flex-1 rounded-xl border border-zinc-800 bg-[#171717] px-3 py-2 text-sm text-white"
            />
            <button
              type="submit"
              disabled={busy || !exerciseName.trim()}
              className="rounded-xl border border-[#00c8ff]/40 px-4 py-2 text-xs font-bold text-[#40edff] disabled:opacity-40"
            >
              + Add
            </button>
          </form>

          <datalist id="exercise-library">{library.data?.exercises.map(exercise => <option key={exercise.id} value={exercise.name} />)}</datalist>
          <div className="space-y-3">
            {active.exercises.map((entry) => {
              const sets = active.sets.filter((s) => s.exerciseId === entry.exerciseId);
              const input = setInputs[entry.exerciseId] ?? { reps: "", weight: "" };
              return (
                <div key={entry.id} className="rounded-xl border border-white/10 bg-[#0d0d0d] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="min-w-0 break-words font-bold">{entry.exercise.name}</h3><button type="button" disabled={busy} className="min-h-11 text-xs text-zinc-500 hover:text-red-300" onClick={() => { if (window.confirm("Remove this exercise and its sets from the session?")) void postJson(`/api/workouts/${active.id}/exercises`, { exerciseId: entry.exerciseId }, "DELETE"); }}>Remove exercise</button></div>
                  {sets.map((s) => (
                    <p key={s.id} className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-300">
                      Set {s.setNumber}: {s.weight !== null ? `${s.weight} lbs × ` : ""}{s.reps} reps
                      {s.weight !== null && <><button type="button" disabled={busy || s.weight < 5} aria-label={`Decrease set ${s.setNumber} weight by five pounds`} className="ui-secondary !px-3 !text-xs" onClick={() => void postJson(`/api/workouts/${active.id}/sets/${s.id}`, { adjustment: -5 }, "PATCH")}>−5 lbs</button><button type="button" disabled={busy || s.weight > 4995} aria-label={`Increase set ${s.setNumber} weight by five pounds`} className="ui-secondary !px-3 !text-xs" onClick={() => void postJson(`/api/workouts/${active.id}/sets/${s.id}`, { adjustment: 5 }, "PATCH")}>+5 lbs</button></>}
                    </p>
                  ))}
                  <form onSubmit={(e) => logSet(e, entry.exerciseId)} className="mt-3 flex flex-wrap gap-2">
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      aria-label="Weight in pounds"
                      placeholder="Weight (lbs)"
                      value={input.weight}
                      onChange={(e) => setSetInputs((p) => ({ ...p, [entry.exerciseId]: { ...input, weight: e.target.value } }))}
                      className="w-32 rounded-lg border border-zinc-800 bg-[#171717] px-3 py-1.5 text-sm text-white"
                    />
                    <input
                      type="number"
                      min="1"
                      required
                      aria-label="Repetitions"
                      placeholder="Reps"
                      value={input.reps}
                      onChange={(e) => setSetInputs((p) => ({ ...p, [entry.exerciseId]: { ...input, reps: e.target.value } }))}
                      className="w-24 rounded-lg border border-zinc-800 bg-[#171717] px-3 py-1.5 text-sm text-white"
                    />
                    <button
                      type="submit"
                      disabled={busy || !input.reps}
                      className="rounded-lg bg-[#00c8ff] px-3 py-1.5 text-xs font-extrabold text-black disabled:opacity-40"
                    >
                      Log Set
                    </button>
                  </form>
                  {sets.length > 0 && <button type="button" disabled={busy} onClick={() => void postJson(`/api/workouts/${active.id}/sets`, { exerciseId: entry.exerciseId, repeatLast: true })} className="mt-2 min-h-11 text-xs font-bold text-cyan-300">Repeat last set</button>}
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        <form onSubmit={startWorkout} className="flex flex-wrap gap-2 rounded-2xl border border-white/10 bg-[#111111] p-5">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            aria-label="Workout title"
            maxLength={120}
            placeholder="Workout title (e.g. Push Day)"
            className="min-w-0 flex-1 rounded-xl border border-zinc-800 bg-[#171717] px-3 py-2 text-sm text-white"
          />
          <label className="w-full text-xs text-zinc-400">Workout start (optional)<input type="datetime-local" value={workoutDate} onChange={event => setWorkoutDate(event.target.value)} className="ui-input mt-2" /></label>
          <button
            type="submit"
            disabled={busy || !title.trim()}
            className="rounded-full bg-[#00c8ff] px-5 py-2 text-xs font-extrabold uppercase text-black disabled:opacity-40"
          >
            Start Workout
          </button>
        </form>
      ))}
      {/* past workouts */}
      <section className="space-y-2">
        <h2 className="text-xs font-bold uppercase tracking-widest text-zinc-400">Completed Workouts</h2>
        {completed.length === 0 ? (
          <p className="text-sm text-zinc-500">No completed workouts yet.</p>
        ) : (
          completed.map((w) => (
            <div key={w.id} className="rounded-xl border border-white/10 bg-[#111111] p-4">
              <Link href={`/workouts/${w.id}`} className="ui-link break-words font-bold">{w.title}</Link><p className="mt-2 text-xs text-zinc-500">{w.completedAt?.slice(0,10)}</p>
              <p className="text-xs text-zinc-400">
                {w.exercises.length} exercises · {w.sets.length} sets
                {w.personalRecords.length > 0 && ` · ${w.personalRecords.length} PRs`}
              </p>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
