import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

const workoutInclude = {
  exercises: { orderBy: { createdAt: "asc" as const }, include: { exercise: true } },
  sets: { orderBy: [{ exerciseId: "asc" as const }, { setNumber: "asc" as const }] },
  personalRecords: { orderBy: { achievedAt: "desc" as const }, include: { exercise: true } },
};

// get all workouts for the logged in user
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const workouts = await prisma.workout.findMany({
    where: { userId: user.id },
    orderBy: { startedAt: "desc" },
    include: workoutInclude,
  });

  return NextResponse.json({ workouts });
}

// start a new workout session
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const title = typeof body?.title === "string" ? body.title.trim() : "";
  const notes = typeof body?.notes === "string" ? body.notes.trim() || null : null;

  if (!title || title.length > 120) {
    return NextResponse.json({ error: "Title must be 1-120 characters." }, { status: 400 });
  }

  const startedAt = body?.startedAt ? new Date(body.startedAt) : new Date();
  if (!Number.isFinite(startedAt.getTime()) || startedAt > new Date()) return NextResponse.json({ error: "Choose a valid workout start date, not in the future." }, { status: 400 });

  const workout = await prisma.workout.create({
    data: { userId: user.id, title, notes, startedAt, completedAt: null },
    include: workoutInclude,
  });

  return NextResponse.json({ workout }, { status: 201 });
}
