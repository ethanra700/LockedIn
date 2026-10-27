import "server-only";
import { prisma } from "@/lib/db";

export async function canAccessPost(
  postId: string,
  userId: string
) {
  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: {
      userId: true,
      user: {
        select: {
          privacy: true,
        },
      },
    },
  });

  if (!post) return false;

  // Authors can interact with their own posts.
  if (post.userId === userId) return true;

  const friendship = await prisma.friendship.findFirst({
    where: {
      status: "ACCEPTED",
      OR: [
        { senderId: userId, receiverId: post.userId },
        { senderId: post.userId, receiverId: userId },
      ],
    },
  });

  // LockedIN's feed only shows accepted friends.
  return Boolean(
    friendship && post.user.privacy !== "PRIVATE"
  );
}