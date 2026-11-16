import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

type Context = { params: Promise<{ workoutId: string }> };

export async function POST(request: Request, { params }: Context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workoutId } = await params;
  const workout = await prisma.workout.findFirst({
    where: { id: workoutId, userId: user.id },
  });

  if (!workout) return NextResponse.json({ error: "Workout not found" }, { status: 404 });
  if (workout.completedAt) {
    return NextResponse.json({ error: "Workout is already completed." }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const exerciseId = typeof body?.exerciseId === "string" ? body.exerciseId.trim() : "";
  const reps = Number(body?.reps);
  const hasWeight = body?.weight !== undefined && body?.weight !== null && body?.weight !== "";
  const weight = hasWeight ? Number(body.weight) : null;

  if (!exerciseId) {
    return NextResponse.json({ error: "exerciseId is required." }, { status: 400 });
  }
  if (!Number.isInteger(reps) || reps < 1 || reps > 1000) {
    return NextResponse.json({ error: "Reps must be a whole number (1-1000)." }, { status: 400 });
  }
  if (weight !== null && (!Number.isFinite(weight) || weight < 0 || weight > 5000)) {
    return NextResponse.json({ error: "Weight must be between 0 and 5000." }, { status: 400 });
  }

  const exercise = await prisma.exercise.findUnique({ where: { id: exerciseId } });
  if (!exercise) return NextResponse.json({ error: "Exercise not found" }, { status: 404 });

  await prisma.workoutExercise.upsert({
    where: { workoutId_exerciseId: { workoutId: workout.id, exerciseId: exercise.id } },
    update: {},
    create: { workoutId: workout.id, exerciseId: exercise.id },
  });

  const lastSet = await prisma.workoutSet.findFirst({
    where: { workoutId: workout.id, exerciseId: exercise.id },
    orderBy: { setNumber: "desc" },
    select: { setNumber: true },
  });

  const set = await prisma.workoutSet.create({
    data: {
      workoutId: workout.id,
      exerciseId: exercise.id,
      setNumber: (lastSet?.setNumber ?? 0) + 1,
      reps,
      weight: weight !== null ? Math.round(weight * 100) / 100 : null,
    },
  });

  return NextResponse.json({ set }, { status: 201 });
}
