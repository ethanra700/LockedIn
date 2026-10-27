
"use client";

import { useEffect, useState } from "react";
import PostInteractions from "@/components/PostInteractions";

type FeedPost = {
  id: string;
  caption: string | null;
  createdAt: string;
  author: {
    id: string;
    username: string;
    displayName: string | null;
  };
  workout: {
    id: string;
    title: string;
    completedAt: string;
    photos: {
      id: string;
      url: string | null;
    }[];
  } | null;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
};

export default function FeedPage() {
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadFeed() {
      try {
        const response = await fetch("/api/feed", {
          credentials: "same-origin",
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error(
            response.status === 401
              ? "Please sign in to view your feed."
              : "Unable to load the activity feed."
          );
        }

        const data = await response.json();
        setPosts(data.posts);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Something went wrong."
        );
      } finally {
        setLoading(false);
      }
    }

    loadFeed();
  }, []);

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="mb-2 text-3xl font-bold">
        Friends Activity
      </h1>
      <p className="mb-8 text-gray-500">
        See what your friends have been working on.
      </p>

      {loading && <p>Loading activity...</p>}

      {error && (
        <p role="alert" className="text-red-500">
          {error}
        </p>
      )}

      {!loading && !error && posts.length === 0 && (
        <div className="rounded-xl border p-6 text-center">
          <p className="font-medium">No activity yet</p>
          <p className="mt-2 text-gray-500">
            Add friends to see their workout updates.
          </p>
        </div>
      )}

      <div className="space-y-5">
        {posts.map((post) => (
          <article
            key={post.id}
            className="rounded-xl border p-5"
          >
            <div className="mb-4">
              <p className="font-semibold">
                {post.author.displayName ||
                  post.author.username}
              </p>
              <p className="text-sm text-gray-500">
                @{post.author.username} ·{" "}
                {new Date(post.createdAt).toLocaleString()}
              </p>
            </div>

            {post.workout && (
              <h2 className="mb-2 text-xl font-semibold">
                {post.workout.title}
              </h2>
            )}

            {post.caption && (
              <p className="mb-4 whitespace-pre-wrap">
                {post.caption}
              </p>
            )}

            {post.workout?.photos.map((photo) =>
              photo.url ? (
                <img
                  key={photo.id}
                  src={photo.url}
                  alt="Workout check-in"
                  className="mb-3 w-full rounded-lg object-cover"
                />
              ) : null
            )}

            <PostInteractions
              postId={post.id}
              initialLikeCount={post.likeCount}
              initialCommentCount={post.commentCount}
              initiallyLiked={post.likedByMe}
            />
          </article>
        ))}
      </div>
    </main>
  );
}
