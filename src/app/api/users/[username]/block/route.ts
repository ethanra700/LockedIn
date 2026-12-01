import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

type Context = {
  params: Promise<{ username: string }>;
};

/////////////////////////////////////
// POST blocks a user and removes any pending request or friendship.
export async function POST(_request: Request, { params }: Context) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { username: rawUsername } = await params;
    const username = rawUsername.trim().toLowerCase();
    const target = await prisma.user.findUnique({
      where: { username },
      select: { id: true },
    });

    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    if (target.id === user.id) {
      return NextResponse.json(
        { error: "You cannot block yourself" },
        { status: 400 },
      );
    }

    await prisma.$transaction(async (transaction) => {
      await transaction.friendship.deleteMany({
        where: {
          status: { in: ["PENDING", "ACCEPTED"] },
          OR: [
            { senderId: user.id, receiverId: target.id },
            { senderId: target.id, receiverId: user.id },
          ],
        },
      });

      await transaction.friendship.upsert({
        where: {
          senderId_receiverId: {
            senderId: user.id,
            receiverId: target.id,
          },
        },
        update: { status: "BLOCKED" },
        create: {
          senderId: user.id,
          receiverId: target.id,
          status: "BLOCKED",
        },
      });
    });

    return NextResponse.json({ blocked: true });
  } catch (error) {
    console.error("User block failed", error);
    return NextResponse.json(
      { error: "Unable to block user" },
      { status: 500 },
    );
  }
}

// DELETE removes only the block created by the logged-in user.
export async function DELETE(_request: Request, { params }: Context) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { username: rawUsername } = await params;
    const username = rawUsername.trim().toLowerCase();
    const target = await prisma.user.findUnique({
      where: { username },
      select: { id: true },
    });

    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    if (target.id === user.id) {
      return NextResponse.json(
        { error: "You cannot unblock yourself" },
        { status: 400 },
      );
    }

    const removed = await prisma.friendship.deleteMany({
      where: {
        senderId: user.id,
        receiverId: target.id,
        status: "BLOCKED",
      },
    });

    return NextResponse.json({ unblocked: removed.count > 0 });
  } catch (error) {
    console.error("User unblock failed", error);
    return NextResponse.json(
      { error: "Unable to unblock user" },
      { status: 500 },
    );
  }
}
