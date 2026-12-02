import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

type Context = { params: Promise<{ workoutId: string }> };

// add an exercise to an active workout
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
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const category = typeof body?.category === "string" ? body.category.trim() || null : null;

  if (!name || name.length > 80) {
    return NextResponse.json({ error: "Exercise name must be 1-80 characters." }, { status: 400 });
  }

  // reuse existing exercise if it already exists, otherwise create it
  const exercise =
    (await prisma.exercise.findFirst({
      where: { name: { equals: name, mode: "insensitive" } },
    })) ??
    (await prisma.exercise.create({ data: { name, category } }));

  const workoutExercise = await prisma.workoutExercise.upsert({
    where: { workoutId_exerciseId: { workoutId: workout.id, exerciseId: exercise.id } },
    update: {},
    create: { workoutId: workout.id, exerciseId: exercise.id },
    include: { exercise: true },
  });

  return NextResponse.json({ workoutExercise }, { status: 201 });
}

export async function DELETE(request: Request, { params }: Context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const workoutId = (await params).workoutId;
  const workout = await prisma.workout.findFirst({ where: { id: workoutId, userId: user.id } });
  if (!workout || workout.completedAt) return NextResponse.json({ error: "Active workout not found." }, { status: 404 });
  const body = await request.json().catch(() => null);
  if (typeof body?.exerciseId !== "string") return NextResponse.json({ error: "Choose an exercise." }, { status: 400 });
  await prisma.$transaction(async tx => { await tx.workoutSet.deleteMany({ where: { workoutId, exerciseId: body.exerciseId } }); await tx.workoutExercise.deleteMany({ where: { workoutId, exerciseId: body.exerciseId } }); });
  return NextResponse.json({ removed: true });
}
