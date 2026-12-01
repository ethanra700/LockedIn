import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
export async function DELETE(_request: Request, { params }: { params: Promise<{ friendshipId: string }> }) {
  const user = await getCurrentUser(); if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { friendshipId } = await params;
  const removed = await prisma.friendship.deleteMany({ where: { id: friendshipId, status: "ACCEPTED", OR: [{ senderId: user.id }, { receiverId: user.id }] } });
  return removed.count ? NextResponse.json({ removed: true }) : NextResponse.json({ error: "Friendship not found" }, { status: 404 });
}
