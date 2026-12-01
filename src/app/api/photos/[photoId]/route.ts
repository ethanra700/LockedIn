import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { areUsersBlocked } from "@/lib/post-access";
import { getSupabaseStorage, PHOTO_BUCKET } from "@/lib/supabase-storage";
async function access(photoId: string) {
  const user = await getCurrentUser(); if (!user) return null;
  const photo = await prisma.workoutPhoto.findUnique({ where: { id: photoId }, include: { workout: { select: { userId: true, user: { select: { privacy: true } } } } } });
  if (!photo) return null;
  const owner = photo.workout.userId === user.id;
  if (!owner && await areUsersBlocked(user.id, photo.workout.userId)) return null;
  const friend = owner ? true : await prisma.friendship.findFirst({ where: { status: "ACCEPTED", OR: [{ senderId: user.id, receiverId: photo.workout.userId }, { receiverId: user.id, senderId: photo.workout.userId }] } });
  return owner || friend || photo.workout.user.privacy === "PUBLIC" ? { photo, owner } : null;
}
export async function GET(_request: Request, { params }: { params: Promise<{ photoId: string }> }) {
  const allowed = await access((await params).photoId); if (!allowed) return NextResponse.json({ error: "Photo not found" }, { status: 404 });
  try { const { data, error } = await getSupabaseStorage().storage.from(PHOTO_BUCKET).createSignedUrl(allowed.photo.storageKey, 300); if (error || !data) throw new Error(); return NextResponse.json({ url: data.signedUrl }, { headers: { "Cache-Control": "private, no-store" } }); }
  catch { return NextResponse.json({ error: "Photos are temporarily unavailable. Try again later." }, { status: 503 }); }
}
export async function DELETE(_request: Request, { params }: { params: Promise<{ photoId: string }> }) {
  const allowed = await access((await params).photoId); if (!allowed?.owner) return NextResponse.json({ error: "Photo not found" }, { status: 404 });
  try { const { error } = await getSupabaseStorage().storage.from(PHOTO_BUCKET).remove([allowed.photo.storageKey]); if (error) throw new Error(); await prisma.workoutPhoto.delete({ where: { id: allowed.photo.id } }); return NextResponse.json({ deleted: true }); }
  catch { return NextResponse.json({ error: "Unable to remove photo. Please try again." }, { status: 503 }); }
}
