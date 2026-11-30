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
  //Old code was replaced below to ensure that the workout completion and feed post creation happen in a single transaction, preventing race conditions.
  //await prisma.workout.update({
  //  where: { id: existing.id },
  //  data: { completedAt },
  //});
  const completed = await prisma.$transaction(async (transaction) => {
    const result = await transaction.workout.updateMany({
      where: {
        id: existing.id,
        userId: user.id,
        completedAt: null,
      },
      data: { completedAt },
    });

    if (result.count === 0) return false;

    // Create a feed post as part of completing the workout.
    await transaction.post.create({
      data: {
        userId: user.id,
        workoutId: existing.id,
      },
    });

    return true;
  });

  if (!completed) {
    return NextResponse.json({ error: "Workout is already completed." }, { status: 400 });
  }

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
