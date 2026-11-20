"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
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
  const [exerciseName, setExerciseName] = useState("");
  const [setInputs, setSetInputs] = useState<Record<string, { reps: string; weight: string }>>({});
  const [newPRs, setNewPRs] = useState<PRItem[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadWorkouts = useCallback((signal?: AbortSignal) => {
    return fetch("/api/workouts", { cache: "no-store", signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("Failed to load workouts."))))
      .then((data) => {
        if (!signal?.aborted) setWorkouts(data.workouts ?? []);
      })
      .catch((err) => {
        if (!signal?.aborted) setError(err instanceof Error ? err.message : "Error loading workouts.");
      });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadWorkouts(controller.signal);
    return () => controller.abort();
  }, [loadWorkouts]);

  const active = workouts.find((w) => !w.completedAt) ?? null;
  const completed = workouts.filter((w) => Boolean(w.completedAt));

  async function postJson(url: string, body: unknown) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(url, {
        method: "POST",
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

  async function startWorkout(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setNewPRs([]);
    const data = await postJson("/api/workouts", { title: title.trim() });
    if (data) setTitle("");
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
    if (data) setNewPRs(data.newPersonalRecords ?? []);
  }

  return (
    <div className="space-y-6">
      {error && <p className="rounded-xl border border-red-400/20 bg-red-950/20 p-3 text-sm text-red-300">{error}</p>}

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

      {active ? (
        <section className="space-y-4 rounded-2xl border border-[#00c8ff]/30 bg-[#111111] p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#00c8ff]">Active Session</p>
              <h2 className="text-xl font-black">{active.title}</h2>
            </div>
            <button
              type="button"
              onClick={completeWorkout}
              disabled={busy}
              className="rounded-full bg-[#00c8ff] px-4 py-2 text-xs font-extrabold uppercase text-black disabled:opacity-40"
            >
              Complete Workout
            </button>
          </div>

          <form onSubmit={addExercise} className="flex gap-2">
            <input
              value={exerciseName}
              onChange={(e) => setExerciseName(e.target.value)}
              placeholder="Add exercise (e.g. Bench Press)"
              className="flex-1 rounded-xl border border-zinc-800 bg-[#171717] px-3 py-2 text-sm text-white"
            />
            <button
              type="submit"
              disabled={busy || !exerciseName.trim()}
              className="rounded-xl border border-[#00c8ff]/40 px-4 py-2 text-xs font-bold text-[#40edff] disabled:opacity-40"
            >
              + Add
            </button>
          </form>

          <div className="space-y-3">
            {active.exercises.map((entry) => {
              const sets = active.sets.filter((s) => s.exerciseId === entry.exerciseId);
              const input = setInputs[entry.exerciseId] ?? { reps: "", weight: "" };
              return (
                <div key={entry.id} className="rounded-xl border border-white/10 bg-[#0d0d0d] p-4">
                  <h3 className="font-bold">{entry.exercise.name}</h3>
                  {sets.map((s) => (
                    <p key={s.id} className="mt-1 text-xs text-zinc-300">
                      Set {s.setNumber}: {s.weight !== null ? `${s.weight} lbs × ` : ""}{s.reps} reps
                    </p>
                  ))}
                  <form onSubmit={(e) => logSet(e, entry.exerciseId)} className="mt-3 flex flex-wrap gap-2">
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      placeholder="Weight (lbs)"
                      value={input.weight}
                      onChange={(e) => setSetInputs((p) => ({ ...p, [entry.exerciseId]: { ...input, weight: e.target.value } }))}
                      className="w-32 rounded-lg border border-zinc-800 bg-[#171717] px-3 py-1.5 text-sm text-white"
                    />
                    <input
                      type="number"
                      min="1"
                      required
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
            placeholder="Workout title (e.g. Push Day)"
            className="flex-1 rounded-xl border border-zinc-800 bg-[#171717] px-3 py-2 text-sm text-white"
          />
          <button
            type="submit"
            disabled={busy || !title.trim()}
            className="rounded-full bg-[#00c8ff] px-5 py-2 text-xs font-extrabold uppercase text-black disabled:opacity-40"
          >
            Start Workout
          </button>
        </form>
      )}

      <section className="space-y-2">
        <h2 className="text-xs font-bold uppercase tracking-widest text-zinc-400">Completed Workouts</h2>
        {completed.length === 0 ? (
          <p className="text-sm text-zinc-500">No completed workouts yet.</p>
        ) : (
          completed.map((w) => (
            <div key={w.id} className="rounded-xl border border-white/10 bg-[#111111] p-4">
              <p className="font-bold">{w.title}</p>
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
