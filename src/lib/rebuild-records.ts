import type { Prisma } from "@/generated/prisma/client";
import { buildBestMap, detectPersonalRecords } from "@/lib/pr-detection";
export async function rebuildRecords(userId: string, tx: Prisma.TransactionClient) {
  const workouts = await tx.workout.findMany({ where: { userId, completedAt: { not: null } }, orderBy: [{ completedAt: "asc" }, { id: "asc" }], include: { sets: true } });
  const history: { userId: string; workoutId: string; exerciseId: string; recordType: string; value: number; reps: number; weight: number | null; achievedAt: Date }[] = [];
  for (const workout of workouts) { const found = detectPersonalRecords(workout.sets, buildBestMap(history)); history.push(...found.map(record => ({ ...record, userId, workoutId: workout.id, achievedAt: workout.completedAt! }))); }
  await tx.personalRecord.deleteMany({ where: { userId } });
  if (history.length) await tx.personalRecord.createMany({ data: history });
}
