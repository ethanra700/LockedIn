import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import AppNavigation from "@/components/AppNavigation";
import LockedInLogo from "@/components/LockedInLogo";
import SignOutButton from "@/components/SignOutButton";

export default async function AppShell({ children, title, description }: { children: ReactNode; title?: string; description?: string }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const pendingFriendRequests = await prisma.friendship.count({
    where: { receiverId: user.id, status: "PENDING" },
  });
  return <main className="min-h-screen flex-1 bg-[#080808] pb-28 font-sans text-white [color-scheme:dark] md:pb-12">
    <a href="#page-content" className="sr-only bg-cyan-300 p-3 text-black focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50">Skip to content</a>
    <header className="border-b border-white/10"><div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8"><Link href="/dashboard" aria-label="LockedIN The Arena" className="flex items-center gap-2 [&>svg]:size-11"><LockedInLogo /><span className="text-2xl font-black tracking-[-0.06em]">LOCKED<span className="text-cyan-400">IN</span></span></Link><div className="flex items-center gap-2"><Link href="/profile" className="hidden max-w-44 truncate text-sm text-zinc-400 hover:text-cyan-300 sm:block">@{user.username}</Link><SignOutButton /></div></div></header>
    <div className="mx-auto grid max-w-6xl gap-8 px-5 py-8 sm:px-8 md:grid-cols-[190px_minmax(0,1fr)] lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-12"><aside className="contents md:block"><AppNavigation pendingFriendRequests={pendingFriendRequests} /></aside><div id="page-content" className="min-w-0">{title && <header className="mb-8"><h1 className="break-words text-3xl font-black uppercase tracking-tight sm:text-5xl">{title}</h1>{description && <p className="mt-3 text-sm leading-6 text-zinc-400">{description}</p>}</header>}{children}</div></div>
  </main>;
}
