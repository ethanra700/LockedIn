import "server-only";
import { prisma } from "@/lib/db";

/////////////////////////////////////
// Checks if either user has blocked the other.
export async function areUsersBlocked(userId: string, otherUserId: string) {
  const block = await prisma.friendship.findFirst({
    where: {
      status: "BLOCKED",
      OR: [
        { senderId: userId, receiverId: otherUserId },
        { senderId: otherUserId, receiverId: userId },
      ],
    },
    select: { id: true },
  });

  return Boolean(block);
}

// Checks if a user can access a specific post based on friendship and block status.
export async function canAccessPost(
  postId: string,
  userId: string
) {
  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: {
      userId: true,
    },
  });

  if (!post) return false;

  // Authors can interact with their own posts.
  if (post.userId === userId) return true;

  // If either user has blocked the other, access is denied.
  if (await areUsersBlocked(userId, post.userId)) return false;

  // Check if the post owner has a private profile and if the user is an accepted friend.
  const friendship = await prisma.friendship.findFirst({
    where: {
      status: "ACCEPTED",
      OR: [
        { senderId: userId, receiverId: post.userId },
        { senderId: post.userId, receiverId: userId },
      ],
    },
  });

  // Private profiles are visible to accepted friends, never to strangers.
  return Boolean(friendship);
}
