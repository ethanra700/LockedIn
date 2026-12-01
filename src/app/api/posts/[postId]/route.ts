import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
export async function DELETE(_request: Request, { params }: { params: Promise<{ postId: string }> }) {
  const user = await getCurrentUser(); if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const deleted = await prisma.post.deleteMany({ where: { id: (await params).postId, userId: user.id } });
  return deleted.count ? NextResponse.json({ deleted: true }) : NextResponse.json({ error: "Post not found" }, { status: 404 });
}
