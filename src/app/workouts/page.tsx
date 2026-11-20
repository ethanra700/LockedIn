import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import LockedInLogo from "@/components/LockedInLogo";
import SignOutButton from "@/components/SignOutButton";
import WorkoutTracker from "@/components/WorkoutTracker";

export default async function WorkoutsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <main className="min-h-screen flex-1 bg-[#080808] pb-16 font-sans text-white [color-scheme:dark]">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4">
          <Link href="/dashboard" className="flex items-center gap-2 [&>svg]:size-10">
            <LockedInLogo />
            <span className="text-xl font-black tracking-tight">
              LOCKED<span className="text-[#00c8ff]">IN</span>
            </span>
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            <Link href="/dashboard" className="text-zinc-400 hover:text-white">The Arena</Link>
            <Link href="/workouts" className="font-bold text-[#40edff]">Workouts</Link>
            <Link href="/prs" className="text-zinc-400 hover:text-white">PR History</Link>
            <SignOutButton />
          </nav>
        </div>
      </header>
      <div className="mx-auto max-w-2xl px-5 py-8">
        <h1 className="mb-6 text-3xl font-black uppercase tracking-tight">Workouts</h1>
        <WorkoutTracker />
      </div>
    </main>
  );
}
