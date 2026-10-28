"use client";

export default function DashboardError({ reset }: { reset: () => void }) {
  return (
    <main className="flex min-h-screen flex-1 items-center justify-center bg-[#080808] px-6 font-sans text-white">
      <div role="alert" className="max-w-md text-center">
        <h1 className="text-3xl font-black uppercase tracking-tight">Couldn’t load The Arena.</h1>
        <p className="mt-4 text-sm leading-6 text-zinc-400">Something interrupted the connection. Try loading your feed again.</p>
        <button onClick={reset} className="mt-6 min-h-11 rounded-full bg-[#00c8ff] px-6 py-3 text-sm font-bold text-black hover:bg-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300">Try again</button>
      </div>
    </main>
  );
}
