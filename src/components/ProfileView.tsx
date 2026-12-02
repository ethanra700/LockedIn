import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { areUsersBlocked } from "@/lib/post-access";
import { getWorkoutStreak } from "@/lib/workout-streak";
import { formatRecordType } from "@/lib/pr-rules";
import AppShell from "@/components/AppShell";
import UserAvatar from "@/components/UserAvatar";
import AdminBadge from "@/components/AdminBadge";
import { FriendAction } from "@/components/FriendsPanel";
import FriendsPanel from "@/components/FriendsPanel";
import ProgressCharts from "@/components/ProgressCharts";
import DeletePostButton from "@/components/DeletePostButton";
import PostInteractions from "@/components/PostInteractions";
import PhotoGallery from "@/components/PhotoGallery";

const tabs = ["posts", "workouts", "progress", "records", "photos", "achievements", "friends"];
export default async function ProfileView({ username, tab = "posts" }: { username?: string; tab?: string }) {
  tab = tabs.includes(tab) ? tab : "posts";
  const viewer = await getCurrentUser(); if (!viewer) redirect("/login");
  const profile = await prisma.user.findUnique({ where: { username: username ?? viewer.username }, select: { id: true, username: true, displayName: true, bio: true, profileImage: true, privacy: true, role: true } });
  if (!profile || (profile.id !== viewer.id && await areUsersBlocked(viewer.id, profile.id))) notFound();
  const owner = profile.id === viewer.id;
  const relationship = owner ? null : await prisma.friendship.findFirst({ where: { status: "ACCEPTED", OR: [{ senderId: viewer.id, receiverId: profile.id }, { receiverId: viewer.id, senderId: profile.id }] } });
  const visible = owner || Boolean(relationship) || profile.privacy === "PUBLIC";
  const name = profile.displayName || profile.username;
  const base = owner ? "/profile" : `/profile/${encodeURIComponent(profile.username)}`;
  const [workouts, records, friends, streak] = visible ? await Promise.all([
    prisma.workout.findMany({ where: { userId: profile.id, completedAt: { not: null } }, orderBy: { completedAt: "desc" }, include: { sets: { include: { exercise: true } }, photos: true } }),
    prisma.personalRecord.findMany({ where: { userId: profile.id }, orderBy: { achievedAt: "desc" }, include: { exercise: true } }),
    prisma.friendship.count({ where: { status: "ACCEPTED", OR: [{ senderId: profile.id }, { receiverId: profile.id }] } }),
    getWorkoutStreak(profile.id),
  ]) : [[], [], 0, null] as const;
  // Feed interactions require ownership or an accepted friendship, even on public profiles.
  const posts = (owner || relationship) && tab === "posts" ? await prisma.post.findMany({ where: { userId: profile.id }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 50, include: { workout: { select: { title: true, id: true, userId: true, photos: { select: { id: true, createdAt: true } } } }, _count: { select: { likes: true, comments: true } }, likes: { where: { userId: viewer.id }, select: { id: true } } } }) : [];
  return <AppShell><section className="ui-card"><div className="flex flex-wrap items-start justify-between gap-5"><div className="flex min-w-0 items-center gap-5"><UserAvatar name={name} image={profile.profileImage} className="size-20 text-2xl" /><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h1 className="break-words text-2xl font-black sm:text-3xl">{name}</h1><AdminBadge role={profile.role} /></div><p className="mt-2 break-all text-sm text-zinc-500">@{profile.username}</p></div></div>{owner ? <Link href="/settings" className="ui-secondary">Edit profile</Link> : <FriendAction user={profile} />}</div>{visible && profile.bio && <p className="mt-5 whitespace-pre-wrap break-words text-sm leading-6 text-zinc-300">{profile.bio}</p>}{visible && <dl className="mt-6 grid grid-cols-2 gap-5 border-t border-white/10 pt-5 sm:grid-cols-4">{[["Workouts",workouts.length],["Friends",friends],["Current streak",streak?.current ?? 0],["Longest streak",streak?.longest ?? 0],["Personal records",records.length]].map(([label,value]) => <div key={label}><dt className="text-xs text-zinc-500">{label}</dt><dd className="mt-2 text-2xl font-black">{value}</dd></div>)}</dl>}</section>
    {!visible ? <div className="ui-card mt-6 text-center"><h2 className="font-bold">This profile is private.</h2><p className="mt-2 text-sm text-zinc-500">Connect as friends to see their fitness journey.</p></div> : <>
      <nav aria-label="Profile sections" className="my-6 flex gap-2 overflow-x-auto pb-3">{tabs.filter(value => owner || value !== "friends").map(value => <Link key={value} href={`${base}?tab=${value}`} aria-current={tab === value ? "page" : undefined} className={`shrink-0 capitalize ${tab === value ? "ui-button" : "ui-secondary"}`}>{value}</Link>)}</nav>
      {tab === "posts" && <div className="space-y-4">{posts.length ? posts.map(post => <article key={post.id} className="ui-card"><p className="text-xs text-zinc-500"><time dateTime={post.createdAt.toISOString()}>{post.createdAt.toLocaleDateString("en-US", { timeZone: "UTC", dateStyle: "medium" })}</time></p>{post.caption && <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7">{post.caption}</p>}{post.workout && post.workout.userId === profile.id && <Link href={`/workouts/${post.workout.id}`} className="ui-link mt-4 block">{post.workout.title}</Link>}{post.workout && post.workout.userId === profile.id && post.workout.photos.length > 0 && <div className="mt-5"><PhotoGallery owner={false} workouts={[]} photos={post.workout.photos.map(photo => ({ id: photo.id, workoutId: post.workout!.id, title: post.workout!.title, date: photo.createdAt.toISOString() }))} /></div>}{owner && <DeletePostButton postId={post.id} />}<PostInteractions postId={post.id} currentUserId={viewer.id} initialLikeCount={post._count.likes} initialCommentCount={post._count.comments} initiallyLiked={post.likes.length > 0} /></article>) : <div className="ui-card text-sm text-zinc-500">{owner ? <>No posts yet. <Link href="/create" className="ui-link">Share your first update.</Link></> : "Become friends to see their posts."}</div>}</div>}
      {tab === "workouts" && <div className="space-y-3">{owner && <Link className="ui-button mb-3" href="/workouts">Log a workout</Link>}{workouts.length ? workouts.map(workout => <Link key={workout.id} href={`/workouts/${workout.id}`} className="ui-card block hover:border-cyan-400/40"><h2 className="break-words font-bold">{workout.title}</h2><p className="mt-2 text-xs text-zinc-500">{workout.completedAt!.toISOString().slice(0,10)} · {new Set(workout.sets.map(set => set.exerciseId)).size} exercises · {workout.sets.length} sets</p></Link>) : <p className="ui-card text-sm text-zinc-500">No completed workouts yet.</p>}</div>}
      {tab === "progress" && <ProgressCharts sessions={workouts.map(workout => ({ date: workout.completedAt!.toISOString(), sets: workout.sets.map(set => ({ exerciseId: set.exerciseId, name: set.exercise.name, weight: set.weight, reps: set.reps })) }))} />}
      {tab === "records" && <div className="space-y-3">{records.length ? records.map(record => <div key={record.id} className="ui-card flex flex-wrap justify-between gap-4"><div><h2 className="break-words font-bold">{record.exercise.name}</h2><p className="mt-2 text-xs text-zinc-500">{formatRecordType(record.recordType)} · {record.achievedAt.toISOString().slice(0,10)}</p></div><p className="text-xl font-black text-cyan-300">{record.value.toFixed(2)} <span className="text-xs">{record.recordType === "MAX_REPS" ? "reps" : "lbs"}</span></p></div>) : <p className="ui-card text-sm text-zinc-500">Complete a workout to earn your first personal record.</p>}</div>}
      {tab === "photos" && <PhotoGallery owner={owner} workouts={workouts.map(workout => ({ id: workout.id, title: workout.title, date: workout.completedAt!.toISOString() }))} photos={workouts.flatMap(workout => workout.photos.map(photo => ({ id: photo.id, workoutId: workout.id, title: workout.title, date: photo.createdAt.toISOString() })))} />}
      {tab === "achievements" && <section className="ui-card"><h2 className="text-xl font-bold">Personal milestones</h2><p className="mt-2 text-sm text-zinc-500">Progress from your saved workouts and records.</p><div className="mt-6 grid gap-3 sm:grid-cols-2">{[["First workout",workouts.length,1],["Five workouts",workouts.length,5],["Ten workouts",workouts.length,10],["First personal record",records.length,1],["Seven-day streak",streak?.longest ?? 0,7],["Thirty-day streak",streak?.longest ?? 0,30]].map(([label,value,target]) => <div key={label} className={`rounded-xl border p-4 ${Number(value) >= Number(target) ? "border-cyan-300/30 bg-cyan-300/5" : "border-white/10"}`}><h3 className="text-sm font-bold">{label}</h3><p className="mt-2 text-xs text-zinc-400">{Number(value) >= Number(target) ? "Reached" : `${value} / ${target}`}</p></div>)}</div><p className="mt-4 text-xs text-zinc-500">These reflect your current saved history; earned badge persistence is not available yet.</p></section>}
      {tab === "friends" && owner && <FriendsPanel />}
    </>}
    {owner && <div className="mt-8 flex flex-wrap gap-4"><Link href="/streaks" className="ui-link text-sm">Streak and rest days</Link><Link href="/settings" className="ui-link text-sm">Account settings</Link></div>}
  </AppShell>;
}
