import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { canAccessPost } from "@/lib/post-access";
import { prisma } from "@/lib/db";
import AppShell from "@/components/AppShell";
import UserAvatar from "@/components/UserAvatar";
import PostInteractions from "@/components/PostInteractions";
import DeletePostButton from "@/components/DeletePostButton";
import PhotoGallery from "@/components/PhotoGallery";
export default async function PostPage({ params }: { params: Promise<{ postId: string }> }) {
  const viewer = await getCurrentUser(); if (!viewer) redirect("/login"); const { postId } = await params;
  if (!await canAccessPost(postId, viewer.id)) notFound();
  const post = await prisma.post.findUnique({ where: { id: postId }, include: { user: { select: { username: true, displayName: true, profileImage: true } }, workout: { include: { photos: true } }, likes: { where: { userId: viewer.id } }, _count: { select: { likes: true, comments: true } } } });
  if (!post) notFound(); const name = post.user.displayName || post.user.username;
  return <AppShell title="Post"><Link href="/dashboard" className="ui-link text-sm">Back to The Arena</Link><article className="ui-card mt-5"><header className="flex flex-wrap items-center justify-between gap-4"><Link href={`/profile/${encodeURIComponent(post.user.username)}`} className="flex items-center gap-3"><UserAvatar name={name} image={post.user.profileImage} /><div><h2 className="font-bold">{name}</h2><p className="text-xs text-zinc-500">@{post.user.username} · {post.createdAt.toISOString().slice(0,10)}</p></div></Link>{post.userId === viewer.id && <DeletePostButton postId={post.id} />}</header>{post.caption && <p className="mt-6 whitespace-pre-wrap break-words text-sm leading-7">{post.caption}</p>}{post.workout && post.workout.userId === post.userId && <Link href={`/workouts/${post.workoutId}`} className="ui-link mt-5 block">{post.workout.title}</Link>}<PostInteractions postId={post.id} currentUserId={viewer.id} initialLikeCount={post._count.likes} initialCommentCount={post._count.comments} initiallyLiked={post.likes.length > 0} /></article>{post.workout && post.workout.userId === post.userId && post.workout.photos.length > 0 && <div className="mt-6"><PhotoGallery owner={false} workouts={[]} photos={post.workout.photos.map(photo => ({ id: photo.id, workoutId: post.workout!.id, title: post.workout!.title, date: photo.createdAt.toISOString() }))} /></div>}</AppShell>;
}
