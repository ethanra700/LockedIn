import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

type Context = { params: Promise<{ workoutId: string }> };

// log a set (reps + optional weight) for an exercise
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

  /////////////////////////////////////
  //Repeat latest set for this exercise when requested.
  if (body?.repeatLast === true) {
    const repeatExerciseId =
      typeof body.exerciseId === "string" ? body.exerciseId.trim() : "";
    if (!repeatExerciseId) {
      return NextResponse.json({ error: "exerciseId is required." }, { status: 400 });
    }
//Find the exercise to repeat and ensure it exists.
    const repeatExercise = await prisma.exercise.findUnique({
      where: { id: repeatExerciseId },
    });
    if (!repeatExercise) {
      return NextResponse.json({ error: "Exercise not found" }, { status: 404 });
    }
//Find the most recent set for this exercise in the current workout.
    const previousSet = await prisma.workoutSet.findFirst({
      where: { workoutId: workout.id, exerciseId: repeatExercise.id },
      orderBy: { setNumber: "desc" },
      select: { setNumber: true, reps: true, weight: true },
    });

    //If no previous set is found, return an error.
    if (!previousSet) {
      return NextResponse.json(
        { error: "There is no previous set for this exercise to repeat." },
        { status: 400 },
      );
    }

    //Ensure the exercise is associated with the workout, creating the association if necessary.
    await prisma.workoutExercise.upsert({
      where: {
        workoutId_exerciseId: {
          workoutId: workout.id,
          exerciseId: repeatExercise.id,
        },
      },
      update: {},
      create: { workoutId: workout.id, exerciseId: repeatExercise.id },
    });
//Create a new set that repeats the previous set's reps and weight.
    const repeatedSet = await prisma.workoutSet.create({
      data: {
        workoutId: workout.id,
        exerciseId: repeatExercise.id,
        setNumber: previousSet.setNumber + 1,
        reps: previousSet.reps,
        weight: previousSet.weight,
      },
    });

    return NextResponse.json({ set: repeatedSet }, { status: 201 });
  }

  if (body?.repeatLast !== undefined && typeof body.repeatLast !== "boolean") {
    return NextResponse.json({ error: "repeatLast must be a boolean." }, { status: 400 });
  }

  /////////////////////////////////////
  // validate inputs and log a new set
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

  // auto increment set number for this exercise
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
