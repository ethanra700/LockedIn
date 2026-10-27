
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createSupabaseServerClient } from "@/lib/supabase/server-client";
import {
  getSupabaseStorage,
  PHOTO_BUCKET,
} from "@/lib/supabase-storage";

export const runtime = "nodejs";

export async function GET() {
  try {
    const auth = await createSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await auth.auth.getUser();

    if (error || !user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Find accepted friendships in either direction.
    const friendships = await prisma.friendship.findMany({
      where: {
        status: "ACCEPTED",
        OR: [
          { senderId: user.id },
          { receiverId: user.id },
        ],
      },
      select: {
        senderId: true,
        receiverId: true,
      },
    });

    const friendIds = [
      ...new Set(
        friendships.map((friendship) =>
          friendship.senderId === user.id
            ? friendship.receiverId
            : friendship.senderId
        )
      ),
    ];

    if (friendIds.length === 0) {
      return NextResponse.json({ posts: [] });
    }

    const posts = await prisma.post.findMany({
      where: {
        userId: { in: friendIds },
        user: {
          privacy: { in: ["PUBLIC", "FRIENDS"] },
        },
      },
      orderBy: [
        { createdAt: "desc" },
        { id: "desc" },
      ],
      take: 20,
      select: {
        id: true,
        caption: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            username: true,
            displayName: true,
          },
        },
        workout: {
          select: {
            id: true,
            title: true,
            completedAt: true,
            photos: {
              select: {
                id: true,
                storageKey: true,
              },
              take: 3,
            },
          },
        },

        // Check if the current user liked this post.
        likes: {
          where: {
            userId: user.id,
          },
          select: {
            id: true,
          },
        },

        _count: {
          select: {
            likes: true,
            comments: true,
          },
        },
      },
    });

    // Create temporary links for private workout photos.
    const storage = getSupabaseStorage();

    const feed = await Promise.all(
      posts.map(async (post) => {
        const photos = await Promise.all(
          (post.workout?.photos ?? []).map(async (photo) => {
            const { data, error } = await storage.storage
              .from(PHOTO_BUCKET)
              .createSignedUrl(photo.storageKey, 300);

            return {
              id: photo.id,
              url: error ? null : data?.signedUrl ?? null,
            };
          })
        );

        return {
          id: post.id,
          caption: post.caption,
          createdAt: post.createdAt,
          author: post.user,
          workout: post.workout
            ? {
                id: post.workout.id,
                title: post.workout.title,
                completedAt: post.workout.completedAt,
                photos,
              }
            : null,

          // Existing interaction counts.
          likeCount: post._count.likes,
          commentCount: post._count.comments,

          // Whether the logged-in user liked this post.
          likedByMe: post.likes.length > 0,
        };
      })
    );

    return NextResponse.json({
      posts: feed,
    });
  } catch (error) {
    console.error("Feed retrieval failed:", error);

    return NextResponse.json(
      { error: "Unable to load activity feed" },
      { status: 500 }
    );
  }
}
