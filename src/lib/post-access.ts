import "server-only";
import { prisma } from "@/lib/db";

/////////////////////////////////////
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

  if (await areUsersBlocked(userId, post.userId)) return false;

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
