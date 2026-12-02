"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

const destinations = [
  { href: "/dashboard", label: "The Arena", icon: "M3 10 12 3l9 7v11H3V10Zm6 11v-8h6v8" },
  { href: "/search", label: "Search", icon: "M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z" },
  { href: "/create", label: "Create", icon: "M12 4v16M4 12h16" },
  { href: "/activity", label: "Activity", icon: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" },
  { href: "/profile", label: "Profile", icon: "M20 21a8 8 0 0 0-16 0M17 7A5 5 0 1 1 7 7a5 5 0 0 1 10 0Z" },
];

export default function AppNavigation({ pendingFriendRequests = 0 }: { pendingFriendRequests?: number }) {
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => { const login = () => router.replace("/login"); window.addEventListener("lockedin-session-expired", login); return () => window.removeEventListener("lockedin-session-expired", login); }, [router]);
  const dialog = useRef<HTMLDialogElement>(null);
  function item(destination: typeof destinations[number], mobile: boolean) {
    const active = pathname === destination.href || (destination.href === "/profile" && ["/profile/", "/workouts", "/prs", "/streaks", "/settings"].some(path => pathname.startsWith(path)));
    const className = mobile
      ? `flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-lg px-1 text-[10px] font-semibold ${active ? "text-cyan-300" : "text-zinc-400 hover:text-white"}`
      : `flex min-h-12 items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold ${active ? "bg-cyan-400/10 text-cyan-300" : "text-zinc-400 hover:bg-white/5 hover:text-white"}`;
    const showBadge = destination.href === "/activity" && pendingFriendRequests > 0;
    const content = <><span className="relative shrink-0"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="size-5"><path d={destination.icon} /></svg>
      {showBadge && mobile && <span aria-hidden="true" className="absolute -right-3 -top-2 min-w-4 rounded-full bg-cyan-300 px-1 text-center text-[9px] leading-4 text-black">{pendingFriendRequests}</span>}
    </span>{destination.label}
      {showBadge && !mobile && <span aria-hidden="true" className="ml-auto min-w-5 rounded-full bg-cyan-300 px-1.5 text-center text-xs leading-5 text-black">{pendingFriendRequests}</span>}
      {showBadge && <span className="sr-only">, {pendingFriendRequests} pending friend {pendingFriendRequests === 1 ? "request" : "requests"}</span>}
    </>;
    return destination.label === "Create"
      ? <button key={destination.href} onClick={() => dialog.current?.showModal()} aria-haspopup="dialog" className={className}>{content}</button>
      : <Link key={destination.href} href={destination.href} aria-current={active ? "page" : undefined} className={className}>{content}</Link>;
  }
  return <>
    <nav aria-label="Main navigation" className="hidden space-y-2 md:block">{destinations.map(destination => item(destination, false))}<div className="mt-6 border-t border-white/10 pt-5"><Link href="/settings" className="block rounded-xl px-4 py-3 text-sm text-zinc-500 hover:text-cyan-300">Settings</Link></div></nav>
    <nav aria-label="Mobile navigation" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-white/10 bg-[#0d0d0d]/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">{destinations.map(destination => item(destination, true))}</nav>
    <dialog ref={dialog} aria-labelledby="create-title" className="fixed left-1/2 top-1/2 m-0 w-[calc(100%_-_2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-zinc-700 bg-[#111] p-6 text-white shadow-2xl backdrop:bg-black/80" onClick={event => { if (event.target === event.currentTarget) { const rect = event.currentTarget.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.current?.close(); } }}>
      <div className="mb-6 flex items-center justify-between"><h2 id="create-title" className="text-2xl font-black">Make your move.</h2><button onClick={() => dialog.current?.close()} aria-label="Close create menu" className="min-h-11 min-w-11 text-xl text-zinc-400">×</button></div>
      <Link href="/workouts?new=1" onClick={() => dialog.current?.close()} className="ui-card mb-3 block hover:border-cyan-400/50"><span className="font-bold text-cyan-300">Log a workout</span><p className="mt-2 text-sm text-zinc-400">Track a session privately. Share it when you choose.</p></Link>
      <Link href="/create" onClick={() => dialog.current?.close()} className="ui-card block hover:border-cyan-400/50"><span className="font-bold text-cyan-300">Create a post</span><p className="mt-2 text-sm text-zinc-400">Share an update or a completed workout with your circle.</p></Link>
    </dialog>
  </>;
}
