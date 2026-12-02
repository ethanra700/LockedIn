import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import AppShell from "@/components/AppShell";
import ActivityList, { type ActivityItem } from "@/components/ActivityList";
export default async function ActivityPage() {
  const user = await getCurrentUser(); if (!user) redirect("/login");
  const blocked = await prisma.friendship.findMany({ where: { status: "BLOCKED", OR: [{ senderId: user.id }, { receiverId: user.id }] }, select: { senderId: true, receiverId: true } });
  const excluded = [user.id, ...blocked.map(item => item.senderId === user.id ? item.receiverId : item.senderId)];
  const [likes, comments, records, incomingRequests] = await Promise.all([
    prisma.like.findMany({ where: { post: { userId: user.id }, userId: { notIn: excluded } }, orderBy: { createdAt: "desc" }, take: 50, include: { user: { select: { username: true } } } }),
    prisma.comment.findMany({ where: { post: { userId: user.id }, userId: { notIn: excluded } }, orderBy: { createdAt: "desc" }, take: 50, include: { user: { select: { username: true } } } }),
    prisma.personalRecord.findMany({ where: { userId: user.id }, orderBy: { achievedAt: "desc" }, take: 20, include: { exercise: true } }),
    prisma.friendship.findMany({
      where: { receiverId: user.id, status: "PENDING" },
      select: { id: true, createdAt: true, sender: { select: { username: true } } },
    }),
  ]);
  const items: ActivityItem[] = [
    ...likes.map(like => ({ id: `like:${like.id}`, title: `@${like.user.username} liked your post`, detail: "Your effort got some recognition.", date: like.createdAt.toISOString(), href: `/posts/${like.postId}` })),
    ...comments.map(comment => ({ id: `comment:${comment.id}`, title: `@${comment.user.username} commented`, detail: comment.content, date: comment.createdAt.toISOString(), href: `/posts/${comment.postId}` })),
    ...records.map(record => ({ id: `record:${record.id}`, title: "New personal record", detail: record.exercise.name, date: record.achievedAt.toISOString(), href: "/prs" })),
    ...incomingRequests.map(request => ({
      id: `friend-request:${request.id}`,
      title: `@${request.sender.username} sent you a friend request`,
      detail: "",
      date: request.createdAt.toISOString(),
      friendRequestId: request.id,
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <AppShell title="Activity" description="The encouragement, conversations, and progress in your circle.">
      <ActivityList items={items} userId={user.id} />
    </AppShell>
  );
}
