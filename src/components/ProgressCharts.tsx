"use client";
import { useMemo, useState } from "react";
import { estimate1RM } from "@/lib/pr-rules";
type Session = { date: string; sets: { exerciseId: string; name: string; reps: number; weight: number | null }[] };
export default function ProgressCharts({ sessions }: { sessions: Session[] }) {
  const exercises = Array.from(new Map(sessions.flatMap(session => session.sets.map(set => [set.exerciseId, set.name] as const))).entries());
  const [exercise, setExercise] = useState(exercises[0]?.[0] ?? "");
  const weeks = useMemo(() => {
    const today = new Date(); today.setUTCHours(0, 0, 0, 0); today.setUTCDate(today.getUTCDate() - (today.getUTCDay() + 6) % 7);
    return Array.from({ length: 12 }, (_, index) => { const start = new Date(today); start.setUTCDate(start.getUTCDate() - (11 - index) * 7); const end = new Date(start); end.setUTCDate(end.getUTCDate() + 7); return { label: start.toISOString().slice(0, 10), value: sessions.filter(session => new Date(session.date) >= start && new Date(session.date) < end).length }; });
  }, [sessions]);
  const dailyBests = new Map<string, number>();
  for (const session of sessions) {
    const date = session.date.slice(0,10);
    const best = Math.max(0, ...session.sets.filter(set => set.exerciseId === exercise && set.weight !== null).map(set => estimate1RM(set.weight!, set.reps)));
    if (best > 0) dailyBests.set(date, Math.max(dailyBests.get(date) ?? 0, best));
  }
  const points = Array.from(dailyBests, ([label,value]) => ({ label,value })).sort((a,b) => a.label.localeCompare(b.label));
  return <div className="space-y-6"><Chart title="Workout frequency" unit="workouts" points={weeks} bars /><section className="ui-card"><label htmlFor="progress-exercise" className="text-sm font-semibold">Strength progression</label><select id="progress-exercise" value={exercise} onChange={event => setExercise(event.target.value)} className="ui-input mt-4"><option value="">Choose an exercise</option>{exercises.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select><div className="mt-5"><Chart title="Estimated one-rep max" unit="lbs" points={points} nested /></div><p className="mt-4 text-xs leading-5 text-zinc-500">Estimated from your logged weights and repetitions using the existing Epley calculation. Frequency weeks begin Monday, UTC.</p></section></div>;
}
function Chart({ title, unit, points, bars = false, nested = false }: { title: string; unit: string; points: { label: string; value: number }[]; bars?: boolean; nested?: boolean }) {
  const max = Math.max(1, ...points.map(point => point.value)); const width = 520;
  const firstDate = points.length ? new Date(points[0].label).getTime() : 0;
  const dateRange = Math.max(1, points.length ? new Date(points[points.length - 1].label).getTime() - firstDate : 1);
  const x = (label: string) => 50 + (new Date(label).getTime() - firstDate) / dateRange * 440;
  return <section className={nested ? "" : "ui-card"}><h3 className="font-bold">{title}</h3><p className="mt-1 text-xs text-zinc-500">{unit}{bars ? " per week · last 12 weeks" : " over time"}</p>{!points.length ? <p className="mt-6 text-sm text-zinc-400">Log a weighted set for this exercise to see your progress.</p> : <><svg viewBox={`0 0 ${width} 210`} role="img" aria-label={`${title}. ${points.length} data points. Values in ${unit}.`} className="mt-5 w-full overflow-visible"><path d="M45 15V175H500" fill="none" stroke="#3f3f46" /><text x="4" y="22" fill="#a1a1aa" fontSize="11">{Math.round(max)}</text><text x="24" y="175" fill="#a1a1aa" fontSize="11">0</text>{bars ? points.map((point, index) => <rect key={point.label} x={50 + index * 37} y={175 - point.value / max * 145} width="23" height={Math.max(1, point.value / max * 145)} rx="3" fill="#00c8ff"><title>{point.label}: {point.value} {unit}</title></rect>) : <><polyline points={points.map(point => `${x(point.label)},${175 - point.value / max * 145}`).join(" ")} fill="none" stroke="#00c8ff" strokeWidth="3" />{points.map((point, index) => <circle key={`${point.label}-${index}`} cx={x(point.label)} cy={175 - point.value / max * 145} r="4" fill="#40edff"><title>{point.label}: {point.value} {unit}</title></circle>)}</>}<text x="45" y="199" fill="#a1a1aa" fontSize="11">{points[0].label}</text><text x="500" y="199" textAnchor="end" fill="#a1a1aa" fontSize="11">{points[points.length - 1].label}</text></svg><details className="mt-4 text-xs text-zinc-400"><summary className="cursor-pointer py-2 text-cyan-300">View data table</summary><div className="max-h-60 overflow-auto"><table className="w-full text-left"><caption className="sr-only">{title} in {unit}</caption><thead><tr><th className="py-2">Date</th><th>{unit}</th></tr></thead><tbody>{points.map((point, index) => <tr key={index} className="border-t border-white/5"><td className="py-2">{point.label}</td><td>{point.value.toFixed(bars ? 0 : 2)}</td></tr>)}</tbody></table></div></details></>}</section>;
}
