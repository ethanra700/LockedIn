import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { rebuildRecords } from "@/lib/rebuild-records";
import { getSupabaseStorage, PHOTO_BUCKET } from "@/lib/supabase-storage";
type Context = { params: Promise<{ workoutId: string }> };
export async function PATCH(request: Request, { params }: Context) {
  const user = await getCurrentUser(); if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { workoutId } = await params;
  const workout = await prisma.workout.findFirst({ where: { id: workoutId, userId: user.id }, include: { sets: true, exercises: true } });
  if (!workout) return NextResponse.json({ error: "Workout not found" }, { status: 404 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body.title !== "string" || !body.title.trim() || body.title.length > 120 || (body.notes !== undefined && typeof body.notes !== "string") || (body.notes?.length ?? 0) > 5000) return NextResponse.json({ error: "Enter a title (1–120 characters) and notes up to 5,000 characters." }, { status: 400 });
  const sets: { id: string; reps: number; weight: number | null }[] | undefined = body.sets;
  if (sets !== undefined && (!Array.isArray(sets) || sets.some(set => !set || !workout.sets.some(existing => existing.id === set.id) || !Number.isInteger(set.reps) || set.reps < 1 || set.reps > 1000 || (set.weight !== null && (typeof set.weight !== "number" || !Number.isFinite(set.weight) || set.weight < 0 || set.weight > 5000))) || new Set(sets.map(set => set.id)).size !== sets.length)) return NextResponse.json({ error: "Enter valid sets: 1–1,000 reps and weight between 0 and 5,000 lbs." }, { status: 400 });
  const startedAt = body.startedAt ? new Date(body.startedAt) : workout.startedAt;
  const completedAt = workout.completedAt && body.completedAt ? new Date(body.completedAt) : workout.completedAt;
  if (!Number.isFinite(startedAt.getTime()) || startedAt > new Date() || (completedAt && (!Number.isFinite(completedAt.getTime()) || completedAt > new Date() || completedAt < startedAt))) return NextResponse.json({ error: "Choose valid dates. Completion must follow the start and cannot be in the future." }, { status: 400 });
  try {
    await prisma.$transaction(async tx => {
      await tx.workout.update({ where: { id: workoutId }, data: { title: body.title.trim(), notes: body.notes?.trim() || null, startedAt, completedAt } });
      if (sets) { await tx.workoutSet.deleteMany({ where: { workoutId, id: { notIn: sets.map(set => set.id) } } }); for (const set of sets) await tx.workoutSet.update({ where: { id: set.id }, data: { reps: set.reps, weight: set.weight } }); }
      if (workout.completedAt) await rebuildRecords(user.id, tx);
    }, { timeout: 30000 });
    return NextResponse.json({ saved: true });
  } catch { return NextResponse.json({ error: "Unable to save workout. Please try again." }, { status: 500 }); }
}
export async function DELETE(_request: Request, { params }: Context) {
  const user = await getCurrentUser(); if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const workout = await prisma.workout.findFirst({ where: { id: (await params).workoutId, userId: user.id }, include: { photos: true } });
  if (!workout) return NextResponse.json({ error: "Workout not found" }, { status: 404 });
  try { await prisma.$transaction(async tx => { await tx.workout.delete({ where: { id: workout.id } }); await rebuildRecords(user.id, tx); }, { timeout: 30000 }); }
  catch { return NextResponse.json({ error: "Unable to delete workout." }, { status: 500 }); }
  let mediaCleanupPending = false;
  if (workout.photos.length) { try { const result = await getSupabaseStorage().storage.from(PHOTO_BUCKET).remove(workout.photos.map(photo => photo.storageKey)); mediaCleanupPending = Boolean(result.error); } catch { mediaCleanupPending = true; } }
  return NextResponse.json({ deleted: true, mediaCleanupPending });
}
