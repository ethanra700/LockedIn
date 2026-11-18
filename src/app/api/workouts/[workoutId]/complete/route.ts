import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { detectAndSaveWorkoutPRs } from "@/lib/pr-detection";

type Context = { params: Promise<{ workoutId: string }> };

export async function POST(_request: Request, { params }: Context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workoutId } = await params;
  const existing = await prisma.workout.findFirst({
    where: { id: workoutId, userId: user.id },
    include: { sets: true },
  });

  if (!existing) {
    return NextResponse.json({ error: "Workout not found" }, { status: 404 });
  }
  if (existing.completedAt) {
    return NextResponse.json({ error: "Workout is already completed." }, { status: 400 });
  }

  const completedAt = new Date();
  await prisma.workout.update({
    where: { id: existing.id },
    data: { completedAt },
  });

  const newPersonalRecords = await detectAndSaveWorkoutPRs(
    user.id,
    existing.id,
    existing.sets,
    completedAt
  );

  const workout = await prisma.workout.findUnique({
    where: { id: existing.id },
    include: {
      exercises: { orderBy: { createdAt: "asc" }, include: { exercise: true } },
      sets: { orderBy: [{ exerciseId: "asc" }, { setNumber: "asc" }] },
      personalRecords: { orderBy: { achievedAt: "desc" }, include: { exercise: true } },
    },
  });

  return NextResponse.json({ workout, newPersonalRecords });
}
