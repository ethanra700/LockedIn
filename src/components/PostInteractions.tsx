
"use client";

import { useState } from "react";

type Comment = {
  id: string;
  content: string;
  createdAt: string;
  user: {
    username: string;
    displayName: string | null;
  };
};

type Props = {
  postId: string;
  initialLikeCount: number;
  initialCommentCount: number;
  initiallyLiked: boolean;
};

export default function PostInteractions({
  postId,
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

  return (
    <div className="mt-4 border-t pt-4">
      <div className="flex gap-5">
        <button
          type="button"
          onClick={toggleLike}
          disabled={busy}
          aria-pressed={liked}
          className="cursor-pointer disabled:opacity-50"
        >
          {liked ? "♥ Liked" : "♡ Like"} ({likeCount})
        </button>

        <button
          type="button"
          onClick={toggleComments}
          className="cursor-pointer"
        >
          Comments ({commentCount})
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-500">
          {error}
        </p>
      )}

      {showComments && (
        <div className="mt-4 space-y-3">
          {comments.map((comment) => (
            <div key={comment.id} className="rounded-lg border p-3">
              <p className="text-sm font-semibold">
                {comment.user.displayName ||
                  comment.user.username}
              </p>
              <p className="mt-1 text-sm">{comment.content}</p>
            </div>
          ))}

          <form onSubmit={submitComment} className="flex gap-2">
            <input
              value={content}
              onChange={(e) => setContent(e.target.value)}
              maxLength={500}
              placeholder="Write a comment..."
              aria-label="Write a comment"
              className="min-w-0 flex-1 rounded-lg border p-2"
            />
            <button
              type="submit"
              disabled={busy || !content.trim()}
              className="rounded-lg border px-4 py-2 disabled:opacity-50"
            >
              Post
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
