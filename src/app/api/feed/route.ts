
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createSupabaseServerClient } from "@/lib/supabase/server-client";
import {
  getSupabaseStorage,
  PHOTO_BUCKET,
} from "@/lib/supabase-storage";

export const runtime = "nodejs";

export async function GET(request: Request) {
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

    //Find accepted friendships in either direction.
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

    /////////////////////////////////////
    //Exclude users involved in a block, even if stale accepted records exist.
    const blocks = await prisma.friendship.findMany({
      where: {
        status: "BLOCKED",
        OR: [
          { senderId: user.id },
          { receiverId: user.id },
        ],
      },
      select: { senderId: true, receiverId: true },
    });

    // Create a set of blocked user IDs for quick lookup.
    const blockedIds = new Set(
      blocks.map((block) =>
        block.senderId === user.id ? block.receiverId : block.senderId
      )
    );

    //Filter out blocked users from the friend list.
    const visibleFriendIds = friendIds.filter((friendId) => !blockedIds.has(friendId));

    const cursor = new URL(request.url).searchParams.get("cursor");

    //Fetch posts from the user and their visible friends. Ordered by creation date and ID.
    const posts = await prisma.post.findMany({
      where: {
        userId: { in: [user.id, ...visibleFriendIds] },
      },
      orderBy: [
        { createdAt: "desc" },
        { id: "desc" },
      ],
      // Limit to 21 posts to determine if there is a next page. The extra post is used to check for the existence of a next page.
      take: 21,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: {
        id: true,
        caption: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            username: true,
            displayName: true,
            profileImage: true,
          },
        },
        //Include workout details, sets, photos, and personal records for each post.
        workout: {
          select: {
            id: true,
            userId: true,
            title: true,
            completedAt: true,
            sets: {
              orderBy: [{ exerciseId: "asc" }, { setNumber: "asc" }],
              select: {
                id: true,
                exerciseId: true,
                setNumber: true,
                reps: true,
                exercise: { select: { name: true } },
              },
            },
            photos: {
              select: {
                id: true,
                storageKey: true,
              },
              take: 3,
            },
            //Sort personal records by achievedAt descending to show the most recent first.
            personalRecords: {
              select: {
                id: true,
                recordType: true,
                value: true,
                exercise: { select: { name: true } },
              },
              orderBy: { achievedAt: "desc" },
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

        //Count likes and comments for each post.
        _count: {
          select: {
            likes: true,
            comments: true,
          },
        },
      },
    });

    // Create temporary links for private workout photos.
    const page = posts.slice(0, 20);

    const feed = await Promise.all(
      page.map(async (post) => {
        // Never expose a workout belonging to a different author.
        const workout = post.workout?.userId === post.user.id ? post.workout : null;
        const photos = await Promise.all(
          (workout?.photos ?? []).map(async (photo) => {
            try {
              const { data, error } = await getSupabaseStorage().storage
                .from(PHOTO_BUCKET)
                .createSignedUrl(photo.storageKey, 300);

              return { id: photo.id, url: error ? null : data?.signedUrl ?? null };
            } catch {
              // A missing photo must not prevent the rest of the feed loading.
              return { id: photo.id, url: null };
            }
          })
        );

        // Return the post data along with workout details, photos, and interaction counts.
        return {
          id: post.id,
          caption: post.caption,
          createdAt: post.createdAt,
          author: post.user,
          workout: workout
            ? {
                id: workout.id,
                title: workout.title,
                completedAt: workout.completedAt,
                exerciseCount: new Set(workout.sets.map(set => set.exerciseId)).size,
                setCount: workout.sets.length,
                exercises: Array.from(new Set(workout.sets.map(set => set.exercise.name))),
                photos,
                personalRecords: workout.personalRecords,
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

    //Return the feed along with a nextCursor for pagination if there are more posts.
    return NextResponse.json({
      posts: feed,
      nextCursor: posts.length > 20 ? page[page.length - 1].id : null,
    });
  } catch (error) {
    // Log the error for debugging purposes.
    console.error("Feed retrieval failed:", error);

    // Return a 500 error response indicating that the feed retrieval failed.
    return NextResponse.json(
      { error: "Unable to load activity feed" },
      { status: 500 }
    );
  }
}
