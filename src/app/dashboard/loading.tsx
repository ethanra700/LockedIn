export default function DashboardLoading() {
  return (
    <main className="min-h-screen flex-1 bg-[#080808] px-6 py-16 font-sans text-white">
      <div role="status" className="mx-auto max-w-2xl">
        <h1 className="text-4xl font-black uppercase tracking-tight">The Arena</h1>
        <p className="mt-3 text-sm text-zinc-400">Getting your feed ready…</p>
        <div aria-hidden="true" className="mt-8 space-y-5 motion-safe:animate-pulse">
          <div className="h-40 rounded-2xl border border-white/10 bg-[#111111]" />
          <div className="h-64 rounded-2xl border border-white/10 bg-[#111111]" />
        </div>
      </div>
    </main>
  );
}
