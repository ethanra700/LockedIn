
"use client";

import { useState } from "react";

type Comment = {
  id: string;
  content: string;
  createdAt: string;
  user: {
    id: string;
    username: string;
    displayName: string | null;
  };
};

type Props = {
  postId: string;
  currentUserId?: string;
  initialLikeCount: number;
  initialCommentCount: number;
  initiallyLiked: boolean;
};

export default function PostInteractions({
  postId,
  currentUserId,
  initialLikeCount,
  initialCommentCount,
  initiallyLiked,
}: Props) {
  const [liked, setLiked] = useState(initiallyLiked);
  const [likeCount, setLikeCount] = useState(initialLikeCount);
  const [commentCount, setCommentCount] = useState(initialCommentCount);
  const [comments, setComments] = useState<Comment[]>([]);
  const [showComments, setShowComments] = useState(false);
  const [content, setContent] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function toggleLike() {
    if (busy) return;
    setBusy(true);
    setError("");

    try {
      const response = await fetch(
        `/api/posts/${postId}/likes`,
        { method: liked ? "DELETE" : "POST" }
      );

      if (!response.ok) throw new Error("Unable to update like");

      const data = await response.json();
      setLiked(data.liked);
      setLikeCount(data.likeCount);
    } catch {
      setError("Could not update like.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleComments() {
    if (showComments) {
      setShowComments(false);
      return;
    }

    setError("");

    try {
      const response = await fetch(
        `/api/posts/${postId}/comments`
      );

      if (!response.ok) throw new Error("Unable to load comments");

      const data = await response.json();
      setComments(data.comments);
      setShowComments(true);
    } catch {
      setError("Could not load comments.");
    }
  }

  async function submitComment(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim() || busy) return;

    setBusy(true);
    setError("");

    try {
      const response = await fetch(
        `/api/posts/${postId}/comments`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content }),
        }
      );

      if (!response.ok) {
        throw new Error("Unable to add comment");
      }

      const data = await response.json();
      setComments((previous) => [...previous, data.comment]);
      setCommentCount((count) => count + 1);
      setContent("");
    } catch {
      setError("Could not add comment.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteComment(commentId: string) {
    if (!window.confirm("Delete your comment?")) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/posts/${postId}/comments?commentId=${encodeURIComponent(commentId)}`, { method: "DELETE" });
      if (!response.ok) throw new Error();
      setComments(previous => previous.filter(comment => comment.id !== commentId));
      setCommentCount(count => Math.max(0, count - 1));
    } catch { setError("Could not delete comment."); } finally { setBusy(false); }
  }

  return (
    <div className="mt-4 border-t border-white/10 pt-4">
      <div className="flex flex-wrap gap-5 text-sm">
        <button
          type="button"
          onClick={toggleLike}
          disabled={busy}
          aria-pressed={liked}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-sm text-cyan-300 hover:text-cyan-100 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300 disabled:opacity-50"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill={liked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.5"><path d="M20.8 4.6a5.4 5.4 0 0 0-7.6 0L12 5.8l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6L12 21l8.8-8.8a5.4 5.4 0 0 0 0-7.6Z" /></svg>
          {liked ? "Liked" : "Like"} ({likeCount})
        </button>

        <button
          type="button"
          onClick={toggleComments}
          aria-expanded={showComments}
          aria-controls={`comments-${postId}`}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-sm text-zinc-400 hover:text-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-300"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M21 11.5a9 9 0 0 1-9 9 10 10 0 0 1-4-.9L3 21l1.4-5A9 9 0 1 1 21 11.5Z" /></svg>
          Comments ({commentCount})
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-300">
          {error}
        </p>
      )}

      {showComments && (
        <div id={`comments-${postId}`} className="mt-4 space-y-3">
          {comments.length === 0 && <p className="text-sm text-zinc-500">No comments yet. Be the first to cheer them on.</p>}
          {comments.map((comment) => (
            <div key={comment.id} className="rounded-sm border border-white/10 bg-white/[0.02] p-3">
              <p className="text-sm font-semibold">
                {comment.user.displayName ||
                  comment.user.username}
              </p>
              <time dateTime={comment.createdAt} className="mt-1 block text-[11px] text-zinc-500">{new Date(comment.createdAt).toLocaleString()}</time>
              <p className="mt-1 whitespace-pre-wrap break-words text-sm text-zinc-300">{comment.content}</p>{currentUserId === comment.user.id && <button disabled={busy} onClick={() => void deleteComment(comment.id)} className="mt-2 min-h-11 text-xs text-red-300">Delete comment</button>}
            </div>
          ))}

          <form onSubmit={submitComment} className="flex gap-2">
            <input
              value={content}
              onChange={(e) => setContent(e.target.value)}
              maxLength={500}
              placeholder="Write a comment..."
              aria-label="Write a comment"
              className="min-w-0 flex-1 rounded-sm border border-zinc-800 bg-[#171717] p-2 text-white placeholder:text-zinc-500 focus:border-cyan-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy || !content.trim()}
              className="rounded-sm bg-[#00c8ff] px-4 py-2 text-sm font-bold text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 disabled:opacity-50"
            >
              Post
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
