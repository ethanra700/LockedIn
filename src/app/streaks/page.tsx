import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getWorkoutStreak, redeemRestDayPass } from "@/lib/workout-streak";

export const metadata: Metadata = { title: "Workout streak | LockedIN" };

async function claimPass(displayedDay: string) {
  "use server";

  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const applied = await redeemRestDayPass(user.id, displayedDay);
  redirect(applied ? "/streaks" : "/streaks?pass=unavailable");
}

export default async function StreaksPage({
  searchParams,
}: {
  searchParams: Promise<{ pass?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const [streak, query] = await Promise.all([getWorkoutStreak(user.id), searchParams]);

  return (
    <main className="min-h-screen flex-1 bg-[#080808] px-5 py-8 text-white">
      <div className="mx-auto max-w-2xl">
        <Link href="/dashboard" className="text-sm font-semibold text-cyan-300 hover:underline">
          Back to The Arena
        </Link>
        <h1 className="mt-5 text-3xl font-black">Workout streak</h1>
        <dl className="mt-6 grid grid-cols-2 gap-4">
          <div className="rounded-xl border border-white/10 p-4">
            <dt className="text-sm text-zinc-400">Current streak</dt>
            <dd className="mt-1 text-2xl font-bold text-cyan-300">
              {streak.current} {streak.current === 1 ? "workout day" : "workout days"}
            </dd>
          </div>
          <div className="rounded-xl border border-white/10 p-4">
            <dt className="text-sm text-zinc-400">Longest streak</dt>
            <dd className="mt-1 text-2xl font-bold">
              {streak.longest} {streak.longest === 1 ? "workout day" : "workout days"}
            </dd>
          </div>
        </dl>
        <section className="mt-6 rounded-xl border border-white/10 p-4" aria-labelledby="pass-title">
          <h2 id="pass-title" className="text-lg font-bold">Rest day pass</h2>
          <p className="mt-2 text-sm text-zinc-400">
            Use a pass to protect your streak today after completing workouts on each of the
            previous two days. You can use up to {streak.weeklyPassLimit} passes per week
            (Monday–Sunday, UTC). Only completed workouts add to your streak.
          </p>
          <p className="mt-3 text-sm">
            {streak.passesUsedThisWeek} of {streak.weeklyPassLimit} passes used this week.
          </p>
          {query.pass === "unavailable" && (
            <p role="alert" className="mt-3 text-sm text-amber-300">A pass could not be applied today.</p>
          )}
          {streak.usedToday && <p className="mt-3 text-sm text-cyan-300">Rest day pass used today.</p>}
          {streak.workedOutToday && !streak.usedToday && (
            <p className="mt-3 text-sm">You already completed a workout today.</p>
          )}
          {!streak.usedToday && !streak.workedOutToday &&
            streak.passesUsedThisWeek >= streak.weeklyPassLimit && (
            <p className="mt-3 text-sm">Your weekly pass limit resets Monday at midnight UTC.</p>
          )}
          {!streak.usedToday && !streak.workedOutToday &&
            streak.passesUsedThisWeek < streak.weeklyPassLimit && !streak.hasTwoConsecutiveWorkoutDays && (
            <p className="mt-3 text-sm">Complete workouts two days in a row to qualify for a pass the next day.</p>
          )}
          {streak.canUseToday && (
            <form action={claimPass.bind(null, streak.today.toISOString())} className="mt-4">
              <button className="rounded-lg bg-cyan-300 px-4 py-2 text-sm font-bold text-black hover:bg-cyan-200">
                Use rest day pass
              </button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
