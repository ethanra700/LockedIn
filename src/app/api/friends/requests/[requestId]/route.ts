import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { areUsersBlocked } from "@/lib/post-access";

type Context = {
  params: Promise<{ requestId: string }>;
};

/////////////////////////////////////
//Accepts or declines an incoming request with { action }.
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

    //Validate the request body to ensure it contains a valid action.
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

    //Retrieve the requestId from the route parameters and find the corresponding friend request.
    const { requestId } = await params;
    const friendRequest = await prisma.friendship.findFirst({
      where: {
        id: requestId,
        receiverId: user.id,
        status: "PENDING",
      },
      select: { id: true, senderId: true },
    });

    //If friend request DNE or is not pending, return a 404 error.
    if (!friendRequest) {
      return NextResponse.json(
        { error: "Incoming request not found" },
        { status: 404 },
      );
    }

    //If the action is "decline", delete the friend request, return a success response.
    if (body.action === "decline") {
      await prisma.friendship.delete({ where: { id: friendRequest.id } });
      return NextResponse.json({ declined: true });
    }

    //If the action is "accept", check if either user is blocked first.
    if (await areUsersBlocked(user.id, friendRequest.senderId)) {
      return NextResponse.json(
        { error: "Cannot accept a request while either user is blocked" },
        { status: 403 },
      );
    }

    //Update friend request status to "ACCEPTED", return a success response.
    const updated = await prisma.friendship.updateMany({
      where: {
        id: friendRequest.id,
        receiverId: user.id,
        status: "PENDING",
      },
      data: { status: "ACCEPTED" },
    });

    //If no rows were updated, it means the request is no longer pending, return a 409 error.
    if (updated.count === 0) {
      return NextResponse.json(
        { error: "Request is no longer pending" },
        { status: 409 },
      );
    }

    //Return a success response indicating that the friend request was successfully accepted.
    return NextResponse.json({ accepted: true });
  } catch (error) {
    // Log the error for debugging purposes and return a 500 error response indicating that the update of the friend request failed.
    console.error("Friend request update failed", error);
    return NextResponse.json(
      { error: "Unable to update friend request" },
      { status: 500 },
    );
  }
}

//Cancels an outgoing pending request.
export async function DELETE(_request: Request, { params }: Context) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    //Retrieve the requestId from the route parameters and attempt to delete the corresponding outgoing friend request.
    const { requestId } = await params;
    const deleted = await prisma.friendship.deleteMany({
      where: {
        id: requestId,
        senderId: user.id,
        status: "PENDING",
      },
    });

    //If no rows were deleted, the outgoing request was not found, return a 404 error.
    if (deleted.count === 0) {
      return NextResponse.json(
        { error: "Outgoing request not found" },
        { status: 404 },
      );
    }

    //Return a success response indicating that the outgoing friend request was successfully cancelled.
    return NextResponse.json({ cancelled: true });
  } catch (error) { 
    //Log the error for debugging purposes, return a 500 error response indicating that the cancellation of the friend request failed.
    console.error("Friend request cancellation failed", error);
    return NextResponse.json(
      { error: "Unable to cancel friend request" },
      { status: 500 },
    );
  }
}
