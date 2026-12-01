import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import LockedInLogo from "@/components/LockedInLogo";
import DashboardFeed from "@/components/DashboardFeed";
import DailyWorkoutReminder from "@/components/DailyWorkoutReminder";
import SignOutButton from "@/components/SignOutButton";
import UserAvatar from "@/components/UserAvatar";

export const metadata: Metadata = { title: "The Arena | LockedIN", description: "Your circle’s workouts, updates, and progress." };

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const friends = await prisma.friendship.count({ where: { status: "ACCEPTED", OR: [{ senderId: user.id }, { receiverId: user.id }] } });
  const name = user.displayName || user.username;

  return (
    <main id="home" className="min-h-screen flex-1 bg-[#080808] pb-24 font-sans text-white [color-scheme:dark] md:pb-12">
      <a href="#feed-heading" className="sr-only rounded bg-cyan-300 p-3 text-black focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50">Skip to feed</a>
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link href="/dashboard" aria-label="LockedIN The Arena" className="flex items-center gap-2 rounded-sm focus-visible:outline-2 focus-visible:outline-cyan-300 [&>svg]:size-11">
            <LockedInLogo /><span className="text-2xl font-black tracking-[-0.06em]">LOCKED<span className="text-[#00c8ff]">IN</span></span>
          </Link>
          <div className="flex items-center gap-3"><span className="hidden max-w-48 truncate text-sm text-zinc-400 sm:block">@{user.username}</span><SignOutButton /></div>
        </div>
      </header>
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-7 sm:px-8 md:grid-cols-[200px_minmax(0,1fr)] md:py-10 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-16">
        <aside className="hidden md:block">
          <nav aria-label="The Arena navigation" className="space-y-3">
            <Link href="/dashboard" aria-current="page" className="flex min-h-12 items-center gap-3 rounded-xl border border-[#00c8ff]/20 bg-[#00c8ff]/10 px-4 py-3 text-sm font-bold text-[#40edff] focus-visible:outline-2 focus-visible:outline-cyan-300"><HomeIcon />The Arena</Link>
            <Link href="/workouts" className="flex min-h-12 items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-zinc-300 transition hover:bg-white/5 hover:text-white focus-visible:outline-2 focus-visible:outline-cyan-300">Workouts</Link>
            <Link href="/prs" className="flex min-h-12 items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-zinc-300 transition hover:bg-white/5 hover:text-white focus-visible:outline-2 focus-visible:outline-cyan-300">PR History</Link>
            <a href="#post-caption" className="flex min-h-12 items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-zinc-300 transition hover:bg-white/5 hover:text-white focus-visible:outline-2 focus-visible:outline-cyan-300"><span aria-hidden="true" className="text-xl">+</span>Create post</a>
          </nav>
          <section aria-label="Your account" className="mt-10 border-t border-white/10 pt-6">
            <div className="flex items-center gap-3"><UserAvatar name={name} image={user.profileImage} /><div className="min-w-0"><h2 className="truncate text-sm font-bold">{name}</h2><p className="truncate text-xs text-zinc-500">@{user.username}</p></div></div>
            {user.bio && <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-6 text-zinc-400">{user.bio}</p>}
            <p className="mt-5 text-sm text-zinc-400"><span className="font-bold text-white">{friends}</span> {friends === 1 ? "friend" : "friends"} in your circle</p>
          </section>
        </aside>
        <section className="min-w-0 w-full max-w-2xl" aria-labelledby="feed-heading">
          <div className="mb-7 flex items-center justify-between gap-4">
            <div><p className="mb-2 text-[10px] font-bold uppercase tracking-[0.24em] text-[#00c8ff]">Your circle, in motion</p><h1 id="feed-heading" className="scroll-mt-6 text-4xl font-black uppercase leading-none tracking-[-0.055em] sm:text-5xl">The Arena.</h1></div>
            <span className="shrink-0 rounded-full border border-white/10 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-zinc-400">Newest first</span>
          </div>
          <Link href="/streaks" className="mb-5 inline-flex rounded-lg border border-white/10 px-4 py-2 text-sm font-semibold text-cyan-300 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-cyan-300">Workout streak</Link>
          <DailyWorkoutReminder userId={user.id} />
          <DashboardFeed currentUserId={user.id} name={name} profileImage={user.profileImage} />
        </section>
      </div>
      <nav aria-label="Mobile The Arena navigation" className="fixed inset-x-0 bottom-0 z-20 flex border-t border-white/10 bg-[#0d0d0d]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <Link href="/dashboard" aria-current="page" className="flex min-h-16 flex-1 items-center justify-center gap-2 text-sm font-bold text-[#40edff] focus-visible:outline-2 focus-visible:outline-cyan-300"><HomeIcon />The Arena</Link>
        <a href="#post-caption" className="flex min-h-16 flex-1 items-center justify-center gap-2 text-sm font-semibold text-zinc-300 focus-visible:outline-2 focus-visible:outline-cyan-300"><span aria-hidden="true" className="text-xl">+</span>Create post</a>
      </nav>
    </main>
  );
}

function HomeIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-5"><path d="m3 10 9-7 9 7v10H3V10Z" /><path d="M9 20v-7h6v7" /></svg>;
}
