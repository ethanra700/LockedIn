import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { areUsersBlocked } from "@/lib/post-access";

type Context = {
  params: Promise<{ username: string }>;
};

//Get username in the URL.
export async function GET(
  _request: Request,
  { params }: Context,
) {
  try {
    //Find usernames without case sensitivity.
    const { username } = await params;
    const cleanUsername = decodeURIComponent(username).trim().toLowerCase();

    //If the username is empty, return an error.
    if (!cleanUsername) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    //Only select fields that are safe to show publicly.
    const profile = await prisma.user.findUnique({
      where: { username: cleanUsername },
      select: {
        id: true,
        username: true,
        displayName: true,
        bio: true,
        profileImage: true,
        privacy: true,
      },
    });

    //If the user is not found, return an error.
    if (!profile) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    //Profile owners can always view their own profile.
    const viewer = await getCurrentUser();
    const isOwner = viewer?.id === profile.id;

    /////////////////////////////////////
    if (viewer && !isOwner && await areUsersBlocked(viewer.id, profile.id)) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    let canViewProfile = isOwner || profile.privacy === "PUBLIC";

    //Only accepted friends can see FRIENDS profiles.
    if (!canViewProfile && (profile.privacy === "FRIENDS" || profile.privacy === "PRIVATE") && viewer) {
      const friendship = await prisma.friendship.findFirst({
        where: {
          status: "ACCEPTED",
          OR: [
            { senderId: viewer.id, receiverId: profile.id },
            { senderId: profile.id, receiverId: viewer.id },
          ],
        },
      });

      canViewProfile = Boolean(friendship);
    }

    //If the viewer is not allowed to see the profile, return a limited version of the profile.
    if (!canViewProfile) {
      return NextResponse.json({
        user: {
          id: profile.id,
          username: profile.username,
          displayName: profile.displayName,
          profileImage: profile.profileImage,
          bio: null,
        },
        limited: true,
      });
    }
    return NextResponse.json({
      user: profile,
      limited: false,
    });
  } catch (error) {
    console.error("Profile lookup failed", error);
    return NextResponse.json(
      { error: "Unable to load profile" },
      { status: 500 },
    );
  }
}
