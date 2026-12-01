import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

/////////////////////////////////////
// Returns accepted friends and both kinds of pending request.
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    //Find accepted friendships in either direction. (A -> B or B -> A)
    const relationships = await prisma.friendship.findMany({
      where: {
        status: { in: ["ACCEPTED", "PENDING", "BLOCKED"] },
        OR: [{ senderId: user.id }, { receiverId: user.id }],
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        status: true,
        senderId: true,
        receiverId: true,
        createdAt: true,
        sender: {
          select: { id: true, username: true, displayName: true, profileImage: true },
        },
        receiver: {
          select: { id: true, username: true, displayName: true, profileImage: true },
        },
      },
    });

    //Separate the relationships into friends, incoming requests, outgoing requests, and blocked users.
    const friends = relationships
      .filter((relationship) => relationship.status === "ACCEPTED")
      .map((relationship) => ({
        friendshipId: relationship.id,
        user:
          relationship.senderId === user.id
            ? relationship.receiver
            : relationship.sender,
        createdAt: relationship.createdAt,
      }));

    const incomingRequests = relationships
      .filter(
        (relationship) =>
          relationship.status === "PENDING" &&
          relationship.receiverId === user.id,
      )
      .map((relationship) => ({
        id: relationship.id,
        user: relationship.sender,
        createdAt: relationship.createdAt,
      }));

    const outgoingRequests = relationships
      .filter(
        (relationship) =>
          relationship.status === "PENDING" &&
          relationship.senderId === user.id,
      )
      .map((relationship) => ({
        id: relationship.id,
        user: relationship.receiver,
        createdAt: relationship.createdAt,
      }));

    const blockedUsers = relationships
      .filter(
        (relationship) =>
          relationship.status === "BLOCKED" &&
          relationship.senderId === user.id,
      )
      .map((relationship) => ({
        id: relationship.id,
        user: relationship.receiver,
        createdAt: relationship.createdAt,
      }));

    return NextResponse.json({
      friends,
      incomingRequests,
      outgoingRequests,
      blockedUsers,
    });
  } catch (error) {
    console.error("Friend list retrieval failed", error);
    return NextResponse.json(
      { error: "Unable to load friends" },
      { status: 500 },
    );
  }
}

// POST /api/friends creates a new friend request.
export async function POST(request: Request) {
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
      !("username" in body) ||
      typeof body.username !== "string"
    ) {
      return NextResponse.json(
        { error: "A username is required" },
        { status: 400 },
      );
    }

    //Trim and normalize the username to lowercase for comparison.
    const username = body.username.trim().toLowerCase();
    if (!username) {
      return NextResponse.json(
        { error: "A username is required" },
        { status: 400 },
      );
    }
    //Get target by username.
    const target = await prisma.user.findUnique({
      where: { username },
      select: {
        id: true,
        username: true,
        displayName: true,
        profileImage: true,
      },
    });

    // If the target user does not exist or is the same as the logged-in user, return an error.
    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    if (target.id === user.id) {
      return NextResponse.json(
        { error: "You cannot send a request to yourself" },
        { status: 400 },
      );
    }

    //Check for existing relationships between the users to prevent duplicate requests or conflicts.
    const existing = await prisma.friendship.findMany({
      where: {
        OR: [
          { senderId: user.id, receiverId: target.id },
          { senderId: target.id, receiverId: user.id },
        ],
      },
      select: { senderId: true, receiverId: true, status: true },
    });

    if (existing.some((relationship) => relationship.status === "BLOCKED")) {
      return NextResponse.json(
        { error: "Cannot send a friend request" },
        { status: 403 },
      );
    }
    if (existing.some((relationship) => relationship.status === "ACCEPTED")) {
      return NextResponse.json(
        { error: "You are already friends" },
        { status: 409 },
      );
    }

    //Check if there is already a pending request in either direction to prevent duplicates.
    if (
      existing.some(
        (relationship) =>
          relationship.status === "PENDING" &&
          relationship.senderId === user.id,
      )
    ) {
      return NextResponse.json(
        { error: "Friend request already sent" },
        { status: 409 },
      );
    }
    if (
      existing.some(
        (relationship) =>
          relationship.status === "PENDING" &&
          relationship.senderId === target.id,
      )
    ) {
      return NextResponse.json(
        { error: "You already have an incoming request from this user" },
        { status: 409 },
      );
    }

    const requestRecord = await prisma.friendship.create({
      data: { senderId: user.id, receiverId: target.id },
      select: { id: true, status: true, createdAt: true },
    });

    return NextResponse.json(
      { request: requestRecord, user: target },
      { status: 201 },
    );
  } catch (error) {
    //Handle specific Prisma error for unique constraint violation (P2002) when a friend request already exists.
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "A friend request already exists" },
        { status: 409 },
      );
    }

    console.error("Friend request creation failed", error);
    return NextResponse.json(
      { error: "Unable to send friend request" },
      { status: 500 },
    );
  }
}
