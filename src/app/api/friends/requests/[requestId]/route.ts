import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { areUsersBlocked } from "@/lib/post-access";

type Context = {
  params: Promise<{ requestId: string }>;
};

/////////////////////////////////////
// PATCH accepts or declines an incoming request with { action }.
export async function PATCH(request: Request, { params }: Context) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      !("action" in body) ||
      (body.action !== "accept" && body.action !== "decline")
    ) {
      return NextResponse.json(
        { error: "Action must be accept or decline" },
        { status: 400 },
      );
    }

    const { requestId } = await params;
    const friendRequest = await prisma.friendship.findFirst({
      where: {
        id: requestId,
        receiverId: user.id,
        status: "PENDING",
      },
      select: { id: true, senderId: true },
    });

    if (!friendRequest) {
      return NextResponse.json(
        { error: "Incoming request not found" },
        { status: 404 },
      );
    }

    if (body.action === "decline") {
      await prisma.friendship.delete({ where: { id: friendRequest.id } });
      return NextResponse.json({ declined: true });
    }

    if (await areUsersBlocked(user.id, friendRequest.senderId)) {
      return NextResponse.json(
        { error: "Cannot accept a request while either user is blocked" },
        { status: 403 },
      );
    }

    const updated = await prisma.friendship.updateMany({
      where: {
        id: friendRequest.id,
        receiverId: user.id,
        status: "PENDING",
      },
      data: { status: "ACCEPTED" },
    });

    if (updated.count === 0) {
      return NextResponse.json(
        { error: "Request is no longer pending" },
        { status: 409 },
      );
    }

    return NextResponse.json({ accepted: true });
  } catch (error) {
    console.error("Friend request update failed", error);
    return NextResponse.json(
      { error: "Unable to update friend request" },
      { status: 500 },
    );
  }
}

// DELETE cancels an outgoing pending request.
export async function DELETE(_request: Request, { params }: Context) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { requestId } = await params;
    const deleted = await prisma.friendship.deleteMany({
      where: {
        id: requestId,
        senderId: user.id,
        status: "PENDING",
      },
    });

    if (deleted.count === 0) {
      return NextResponse.json(
        { error: "Outgoing request not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ cancelled: true });
  } catch (error) {
    console.error("Friend request cancellation failed", error);
    return NextResponse.json(
      { error: "Unable to cancel friend request" },
      { status: 500 },
    );
  }
}
