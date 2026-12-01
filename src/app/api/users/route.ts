import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const query = (new URL(request.url).searchParams.get("query") ?? "").trim();
    const handleSearch = query.startsWith("@");
    const term = (handleSearch ? query.slice(1) : query).slice(0, 80);
    if (term.length < 2) return NextResponse.json({ users: [] });

    // Prisma contains uses a SQL pattern. Treat characters in handles like "_" literally.
    const match = { contains: term.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const };
    const blocked = await prisma.friendship.findMany({
      where: { status: "BLOCKED", OR: [{ senderId: user.id }, { receiverId: user.id }] },
      select: { senderId: true, receiverId: true },
    });
    const excludedIds = [user.id, ...blocked.map(({ senderId, receiverId }) =>
      senderId === user.id ? receiverId : senderId
    )];

    const users = await prisma.user.findMany({
      where: {
        id: { notIn: excludedIds },
        OR: handleSearch ? [{ username: match }] : [{ username: match }, { displayName: match }],
      },
      select: { id: true, username: true, displayName: true, profileImage: true },
      orderBy: { username: "asc" },
      take: 30,
    });
    return NextResponse.json({ users });
  } catch (error) {
    console.error("User search failed", error);
    return NextResponse.json({ error: "Unable to search users right now. Please try again." }, { status: 500 });
  }
}
