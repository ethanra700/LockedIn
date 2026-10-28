import Link from "next/link";
import type { ReactNode } from "react";
import LockedInLogo from "@/components/LockedInLogo";

export default function AuthShell({ title, description, children, signup = false }: {
  title: string;
  description: string;
  children: ReactNode;
  signup?: boolean;
}) {
  return (
    <main className="flex flex-1 items-center justify-center bg-[#080808] px-6 py-12 font-sans text-white [color-scheme:dark] sm:py-16">
      <div className="grid w-full max-w-[380px] items-center gap-12 md:max-w-5xl md:grid-cols-[1.3fr_1fr] md:gap-16">
        <header className="relative flex justify-center border-b border-white/10 pb-12 md:order-2 md:items-center md:self-stretch md:border-b-0 md:pb-0">
          <div aria-hidden="true" className="pointer-events-none absolute -left-8 inset-y-0 hidden w-px bg-gradient-to-b from-transparent via-white/15 to-transparent md:block" />
          <Link href="/" aria-label="LockedIN home" className="flex flex-col items-center gap-3 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-[#00c8ff] [&>svg]:size-40 md:gap-3 md:[&>svg]:size-64">
            <LockedInLogo />
            <span className="text-3xl font-black leading-none tracking-[-0.07em] md:text-5xl">LOCKED<span className="bg-gradient-to-br from-[#40edff] to-[#2563ff] bg-clip-text text-transparent">IN</span></span>
          </Link>
        </header>
        <div className="min-w-0 md:order-1">
        <section aria-labelledby="auth-heading">
          <h1 id="auth-heading" className={`font-black uppercase leading-[0.88] tracking-[-0.065em] ${signup ? "text-5xl sm:text-6xl" : "whitespace-nowrap text-[clamp(1.75rem,7.5vw,3rem)] md:text-[clamp(2rem,4.6vw,3.5rem)]"}`}>{title}</h1>
          <p className="mb-9 mt-4 text-sm leading-6 text-zinc-400">{description}</p>
          {children}
        </section>
        <div className="mt-9 flex flex-wrap items-center justify-center gap-x-2 border-t border-white/15 pt-6 text-sm">
          <p className="text-zinc-400">{signup ? "Already have an account?" : "New to LockedIN?"}</p>
          <Link href={signup ? "/login" : "/signup"} className="rounded-sm py-2 font-bold text-white underline decoration-[#00c8ff] decoration-2 underline-offset-4 transition hover:text-[#40edff] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#00c8ff]">
            {signup ? "Log in" : "Create an account"}
          </Link>
        </div>
        </div>
      </div>
    </main>
  );
}
