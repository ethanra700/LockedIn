import Link from "next/link";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

function utcDayBounds(now: Date) {
  const start = new Date(now);
  start.setUTCHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 1);
  return { start, end };
}

function dismissalCookie(userId: string) {
  return `workout-reminder-dismissed-${userId}`;
}

async function dismissForToday(displayedDay: string) {
  "use server";

  const user = await getCurrentUser();
  if (!user) return;

  const { start, end } = utcDayBounds(new Date());
  if (displayedDay !== start.toISOString()) return;

  (await cookies()).set(dismissalCookie(user.id), displayedDay, {
    expires: end,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/dashboard",
  });
}

export default async function DailyWorkoutReminder({ userId }: { userId: string }) {
  const { start, end } = utcDayBounds(new Date());
  const day = start.toISOString();
  if ((await cookies()).get(dismissalCookie(userId))?.value === day) return null;

  const completedWorkout = await prisma.workout.findFirst({
    where: { userId, completedAt: { gte: start, lt: end } },
    select: { id: true },
  });
  if (completedWorkout) return null;

  return (
    <aside
      aria-labelledby="workout-reminder-title"
      className="mb-5 rounded-xl border border-[#00c8ff]/20 bg-[#00c8ff]/5 p-4"
    >
      <h2 id="workout-reminder-title" className="font-bold">Time for today’s workout?</h2>
      <p className="mt-1 text-sm text-zinc-300">You haven’t completed a workout today.</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Link href="/workouts" className="rounded-lg bg-cyan-300 px-3 py-2 text-sm font-bold text-black hover:bg-cyan-200">
          Go to workouts
        </Link>
        <form action={dismissForToday.bind(null, day)}>
          <button type="submit" className="rounded-lg px-3 py-2 text-sm text-zinc-300 hover:bg-white/5 hover:text-white">
            Dismiss for today
          </button>
        </form>
      </div>
    </aside>
  );
}
