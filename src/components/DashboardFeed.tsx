"use client";

import Image from "next/image";
import Link from "next/link";
import DeletePostButton from "@/components/DeletePostButton";
import UserAvatar from "@/components/UserAvatar";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import PostInteractions from "@/components/PostInteractions";

type FeedPost = {
  id: string;
  caption: string | null;
  createdAt: string;
  author: { id: string; username: string; displayName: string | null; profileImage: string | null };
  workout: { id: string; title: string; completedAt: string; exerciseCount: number; setCount: number; exercises: string[]; photos: { id: string; url: string | null }[] } | null;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
};

export default function DashboardFeed({ currentUserId, name, profileImage }: { currentUserId: string; name: string; profileImage?: string | null }) {
  const router = useRouter();
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState("");
  const [notice, setNotice] = useState("");
  const request = useRef<AbortController | null>(null);
  const publishing = useRef(false);
  const failedCursor = useRef<string | undefined>(undefined);

  const loadFeed = useCallback((cursor?: string) => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    failedCursor.current = cursor;
    return fetch(`/api/feed${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`, {
      credentials: "same-origin", cache: "no-store", signal: controller.signal,
    }).then(async response => {
      if (response.status === 401) { router.replace("/login"); return; }
      if (!response.ok) throw new Error("Unable to load your feed. Please try again.");
      const data = await response.json();
      if (controller.signal.aborted) return;
      setPosts(previous => cursor ? Array.from(new Map([...previous, ...data.posts].map((post: FeedPost) => [post.id, post])).values()) : data.posts);
      setNextCursor(data.nextCursor ?? null);
    }).catch(err => {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Unable to load your feed.");
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
  }, [router]);

  useEffect(() => {
    void loadFeed();
    return () => request.current?.abort();
  }, [loadFeed]);

  function refreshFeed(cursor?: string) {
    setLoading(true);
    setError("");
    void loadFeed(cursor);
  }

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!caption.trim() || publishing.current) return;
    publishing.current = true;
    setPosting(true);
    setPostError("");
    setNotice("");
    try {
      const response = await fetch("/api/posts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ caption }) });
      if (response.status === 401) { router.replace("/login"); return; }
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || "Unable to share your post.");
      setCaption("");
      setNotice("Your post is shared.");
      setLoading(true);
      setError("");
      await loadFeed();
    } catch (err) {
      setPostError(err instanceof Error ? err.message : "Unable to share your post.");
    } finally {
      publishing.current = false;
      setPosting(false);
    }
  }

  return (
    <>
      <form onSubmit={publish} className="mb-8 rounded-2xl border border-white/10 bg-[#111111] p-5 sm:p-6">
        <div className="mb-4 flex items-center gap-3"><UserAvatar name={name} image={profileImage} /><div className="min-w-0"><p className="truncate text-sm font-bold">{name}</p><label htmlFor="post-caption" className="mt-1 block text-xs text-zinc-400">Share a little progress.</label></div></div>
        <textarea id="post-caption" value={caption} onChange={event => setCaption(event.target.value)} required maxLength={2000} disabled={posting} placeholder="A workout, a small win, a new goal…" className="min-h-28 w-full scroll-mt-8 resize-y rounded-xl border border-zinc-800 bg-[#171717] p-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#00c8ff] focus:outline-none focus:ring-1 focus:ring-[#00c8ff] disabled:opacity-50" />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-zinc-500">Shared with your circle. <Link href="/create" className="ui-link ml-2">Attach a workout or photo</Link></p>
          <button disabled={posting || !caption.trim()} className="min-h-11 rounded-full bg-gradient-to-r from-[#40edff] to-[#00c8ff] px-5 py-2.5 text-xs font-extrabold uppercase tracking-wider text-black hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300 disabled:opacity-40">{posting ? "Sharing…" : "Share post"}</button>
        </div>
        {postError && <p role="alert" className="mt-3 text-sm text-red-300">{postError}</p>}
        {notice && <p role="status" className="mt-3 text-sm text-cyan-300">{notice}</p>}
      </form>
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="text-sm font-bold uppercase tracking-widest">Your feed <span className="ml-2 text-[10px] font-medium tracking-normal text-zinc-500">Newest first</span></h2>
        <button onClick={() => refreshFeed()} disabled={loading} className="rounded-sm text-xs font-semibold text-[#00c8ff] hover:text-cyan-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300 disabled:opacity-50">{loading ? "Loading…" : "Refresh"}</button>
      </div>
      {error && <div role="alert" className="mb-5 border border-red-400/20 bg-red-950/20 p-4 text-sm text-red-300">{error}<button onClick={() => refreshFeed(failedCursor.current)} className="ml-3 rounded-sm font-bold underline focus-visible:outline-2 focus-visible:outline-cyan-300">Retry</button></div>}
      {loading && posts.length === 0 && <div role="status" className="space-y-4 py-4"><p className="text-sm text-zinc-400">Loading your circle’s updates…</p><div aria-hidden="true" className="h-44 rounded-2xl border border-white/10 bg-[#111111] motion-safe:animate-pulse" /></div>}
      {!loading && !error && posts.length === 0 && <div className="rounded-2xl border border-dashed border-zinc-800 px-6 py-12 text-center"><p className="text-2xl font-black uppercase tracking-tight">Start the conversation.</p><p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-zinc-500">Share your first update above. Your posts and accepted friends’ updates will appear here.</p><a href="#post-caption" className="mt-5 inline-flex min-h-11 items-center rounded-full bg-[#00c8ff]/10 px-5 text-sm font-bold text-cyan-300 hover:bg-[#00c8ff]/20 focus-visible:outline-2 focus-visible:outline-cyan-300">Create your first post</a><Link href="/search" className="ui-secondary ml-3 mt-5">Find friends</Link></div>}
      <div className="space-y-5" aria-busy={loading}>
        {posts.map(post => {
          const author = post.author.displayName || post.author.username;
          return (
            <article key={post.id} className="overflow-hidden rounded-2xl border border-white/10 bg-[#111111] p-5 sm:p-6">
              <header className="mb-5 flex flex-wrap items-start gap-3">
                <UserAvatar key={`${post.author.id}:${post.author.profileImage}`} name={author} image={post.author.profileImage} />
                <div className="min-w-0"><h3 className="break-words text-sm font-bold"><Link href={`/profile/${encodeURIComponent(post.author.username)}`} className="hover:text-cyan-300">{author}</Link>{post.author.id === currentUserId && <span className="ml-2 text-xs font-normal text-[#00c8ff]">You</span>}</h3><p className="mt-1 break-words text-xs leading-5 text-zinc-500">@{post.author.username}<span className="mx-2" aria-hidden="true">·</span><time dateTime={post.createdAt}>{new Date(post.createdAt).toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}</time></p></div>
                {post.author.id === currentUserId && <div className="ml-auto"><DeletePostButton postId={post.id} onDeleted={() => refreshFeed()} /></div>}
              </header>
              {post.workout && <div className="mb-5 rounded-xl border border-[#00c8ff]/15 bg-[#00c8ff]/[0.04] p-4"><p className="text-[10px] font-bold uppercase tracking-widest text-[#00c8ff]">Workout complete</p><h4 className="mt-2 break-words text-xl font-extrabold"><Link href={`/workouts/${post.workout.id}`} className="hover:text-cyan-300">{post.workout.title}</Link></h4><p className="mt-2 text-xs leading-5 text-zinc-400"><time dateTime={post.workout.completedAt}>{new Date(post.workout.completedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</time><span className="mx-2" aria-hidden="true">·</span>{post.workout.exerciseCount} {post.workout.exerciseCount === 1 ? "exercise" : "exercises"}<span className="mx-2" aria-hidden="true">·</span>{post.workout.setCount} {post.workout.setCount === 1 ? "set" : "sets"}</p>{post.workout.exercises.length > 0 && <details className="mt-3 text-xs text-zinc-400"><summary className="w-fit cursor-pointer rounded-sm py-2 font-semibold text-cyan-300 focus-visible:outline-2 focus-visible:outline-cyan-300">View exercises</summary><ul className="mt-1 list-inside list-disc space-y-2 break-words">{post.workout.exercises.map(exercise => <li key={exercise}>{exercise}</li>)}</ul></details>}</div>}
              {post.caption && <p className="mb-5 whitespace-pre-wrap break-words text-sm leading-7 text-zinc-200">{post.caption}</p>}
              {post.workout?.photos.map(photo => photo.url ? <WorkoutPhoto key={`${photo.id}:${photo.url}`} url={photo.url} author={author} onRefresh={() => refreshFeed()} /> : <p key={photo.id} className="mb-3 text-xs text-zinc-500">Workout photo unavailable.</p>)}
              <PostInteractions key={`${post.id}:${post.likeCount}:${post.commentCount}:${post.likedByMe}`} postId={post.id} currentUserId={currentUserId} initialLikeCount={post.likeCount} initialCommentCount={post.commentCount} initiallyLiked={post.likedByMe} />
            </article>
          );
        })}
      </div>
      {nextCursor && <button onClick={() => refreshFeed(nextCursor)} disabled={loading} className="mt-6 min-h-12 w-full rounded-full border border-zinc-800 py-3 text-sm font-bold text-[#00c8ff] hover:border-cyan-500/50 focus-visible:outline-2 focus-visible:outline-cyan-300 disabled:opacity-50">{loading ? "Loading…" : "Load more posts"}</button>}
    </>
  );
}

function WorkoutPhoto({ url, author, onRefresh }: { url: string; author: string; onRefresh: () => void }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <div className="mb-3 rounded-xl bg-white/5 p-4 text-sm text-zinc-400">Photo unavailable.<button onClick={onRefresh} className="ml-2 min-h-11 rounded-sm font-semibold text-cyan-300 underline focus-visible:outline-2 focus-visible:outline-cyan-300">Refresh photos</button></div>;
  return <Image src={url} alt={`${author}’s workout check-in`} width={1000} height={800} unoptimized onError={() => setFailed(true)} className="mb-3 max-h-[480px] w-full rounded-xl bg-black object-contain" />;
}
