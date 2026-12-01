import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
export async function GET(request: Request) {
  const user = await getCurrentUser(); if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const query = (new URL(request.url).searchParams.get("query") ?? "").trim().slice(0, 80);
  if (query.length < 2) return NextResponse.json({ users: [] });
  const blocked = await prisma.friendship.findMany({ where: { status: "BLOCKED", OR: [{ senderId: user.id }, { receiverId: user.id }] }, select: { senderId: true, receiverId: true } });
  const users = await prisma.user.findMany({ where: { id: { notIn: [user.id, ...blocked.map(item => item.senderId === user.id ? item.receiverId : item.senderId)] }, OR: [{ username: { contains: query, mode: "insensitive" } }, { displayName: { contains: query, mode: "insensitive" } }] }, select: { id: true, username: true, displayName: true, profileImage: true }, orderBy: { username: "asc" }, take: 30 });
  return NextResponse.json({ users });
}
