import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { calculateStreak } from "@/lib/streak-rules";

export async function getWorkoutStreak(
  userId: string,
  db: Pick<Prisma.TransactionClient, "workout" | "restDayPass"> = prisma,
  now = new Date(),
) {
  const [workouts, passes] = await Promise.all([
    db.workout.findMany({
      where: { userId, completedAt: { lte: now } },
      select: { completedAt: true },
    }),
    db.restDayPass.findMany({ where: { userId }, select: { day: true } }),
  ]);

  return calculateStreak(
    workouts.flatMap(({ completedAt }) => completedAt ? [completedAt] : []),
    passes.map(({ day }) => day),
    now,
  );
}

export async function redeemRestDayPass(userId: string, displayedDay: string) {
  return prisma.$transaction(async (tx) => {
    // Serialize pass claims for this user before checking eligibility and the weekly limit.
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR NO KEY UPDATE`;
    const streak = await getWorkoutStreak(userId, tx);
    if (streak.today.toISOString() !== displayedDay) return false;
    if (streak.usedToday) return true;
    if (!streak.canUseToday) return false;

    await tx.restDayPass.create({ data: { userId, day: streak.today } });
    return true;
  }, { isolationLevel: "ReadCommitted" });
}
