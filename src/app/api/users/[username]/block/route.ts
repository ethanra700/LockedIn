import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

type Context = {
  params: Promise<{ username: string }>;
};

/////////////////////////////////////
// Blocks a user and removes any pending request or friendship.
export async function POST(_request: Request, { params }: Context) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    //Get the target user by username and ensure they exist and are not the same as the logged-in user.
    const { username: rawUsername } = await params;
    const username = rawUsername.trim().toLowerCase();
    const target = await prisma.user.findUnique({
      where: { username },
      select: { id: true },
    });

    //If the target user does not exist or is the same as the logged-in user, return an error.
    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    if (target.id === user.id) {
      return NextResponse.json(
        { error: "You cannot block yourself" },
        { status: 400 },
      );
    }

    //Use a transaction to remove any existing friendship or pending request, create a block.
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

      // Create a block entry in the friendship table. If a block already exists, update it to ensure the status is BLOCKED.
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
    //Get the target user by username and ensure they exist and are not the same as the logged-in user.
    const { username: rawUsername } = await params;
    const username = rawUsername.trim().toLowerCase();
    const target = await prisma.user.findUnique({
      where: { username },
      select: { id: true },
    });

    //If the target user does not exist or is the same as the logged-in user, return an error.
    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    if (target.id === user.id) {
      return NextResponse.json(
        { error: "You cannot unblock yourself" },
        { status: 400 },
      );
    }

    //Remove the block created by the logged-in user, if it exists.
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
