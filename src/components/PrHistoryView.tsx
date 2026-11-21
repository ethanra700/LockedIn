"use client";

import { useEffect, useState } from "react";
import { PR_RULES, formatRecordType } from "@/lib/pr-rules";

type PRRecord = {
  id: string;
  recordType: string;
  recordLabel: string;
  value: number;
  reps: number | null;
  weight: number | null;
  achievedAt: string;
  exercise: { id: string; name: string };
  workout: { id: string; title: string } | null;
};

export default function PrHistoryView() {
  const [history, setHistory] = useState<PRRecord[]>([]);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const url = filter
      ? `/api/personal-records?recordType=${encodeURIComponent(filter)}`
      : "/api/personal-records";

    fetch(url, { cache: "no-store", signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("Failed to load PR history."))))
      .then((data) => {
        if (!controller.signal.aborted) setHistory(data.history ?? []);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Error loading PRs.");
      });

    return () => controller.abort();
  }, [filter]);

  return (
    <div className="space-y-4">
      <select
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        aria-label="Filter by PR type"
        className="rounded-lg border border-zinc-800 bg-[#171717] px-3 py-2 text-sm text-white"
      >
        <option value="">All PR Types</option>
        <option value="REP_BASED">Rep-Based PRs</option>
        {PR_RULES.map((r) => (
          <option key={r.recordType} value={r.recordType}>{r.label}</option>
        ))}
      </select>

      {error && <p className="text-sm text-red-300">{error}</p>}

      {history.length === 0 ? (
        <p className="rounded-xl border border-dashed border-zinc-800 p-8 text-center text-sm text-zinc-500">
          No personal records yet. Complete a workout to automatically detect PRs.
        </p>
      ) : (
        <div className="space-y-2">
          {history.map((pr) => (
            <div key={pr.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#111111] px-4 py-3">
              <div>
                <p className="text-sm font-bold">
                  {pr.exercise.name}{" "}
                  <span className="ml-2 text-xs text-[#40edff]">
                    {pr.recordLabel || formatRecordType(pr.recordType)}
                  </span>
                </p>
                <p className="text-xs text-zinc-400">
                  {pr.workout ? `${pr.workout.title} · ` : ""}
                  {new Date(pr.achievedAt).toLocaleDateString()}
                </p>
              </div>
              <div className="text-right">
                <p className="font-black">
                  {pr.value}{pr.recordType === "MAX_REPS" ? " reps" : " lbs"}
                </p>
                {pr.reps !== null && (
                  <p className="text-xs text-zinc-500">
                    {pr.weight !== null ? `${pr.weight} lbs × ` : ""}{pr.reps} reps
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
