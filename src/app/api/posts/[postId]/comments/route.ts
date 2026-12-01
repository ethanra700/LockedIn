import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { canAccessPost } from "@/lib/post-access";
import { createSupabaseServerClient } from "@/lib/supabase/server-client";

type Context = {
  params: Promise<{ postId: string }>;
};

async function getAccess(context: Context) {
  const auth = await createSupabaseServerClient();
  const { data: { user }, error } = await auth.auth.getUser();

  if (error || !user) return null;

  const { postId } = await context.params;
  return {
    userId: user.id,
    postId,
    allowed: await canAccessPost(postId, user.id),
  };
}

export async function GET(_request: Request, context: Context) {
  try {
    const access = await getAccess(context);

    if (!access) {
      return NextResponse.json(
        { error: "Unauthorized" }, { status: 401 }
      );
    }

    if (!access.allowed) {
      return NextResponse.json(
        { error: "Post not found" }, { status: 404 }
      );
    }

    const comments = await prisma.comment.findMany({
      where: { postId: access.postId },
      orderBy: { createdAt: "asc" },
      take: 100,
      select: {
        id: true,
        content: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            username: true,
            displayName: true,
          },
        },
      },
    });

    return NextResponse.json({ comments });
  } catch (error) {
    console.error("Load comments failed", error);
    return NextResponse.json(
      { error: "Unable to load comments" }, { status: 500 }
    );
  }
}

export async function POST(request: Request, context: Context) {
  try {
    const access = await getAccess(context);

    if (!access) {
      return NextResponse.json(
        { error: "Unauthorized" }, { status: 401 }
      );
    }

    if (!access.allowed) {
      return NextResponse.json(
        { error: "Post not found" }, { status: 404 }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON" }, { status: 400 }
      );
    }

    if (!body || typeof body !== "object" ||
        !("content" in body) ||
        typeof body.content !== "string") {
      return NextResponse.json(
        { error: "Comment text is required" }, { status: 400 }
      );
    }

    const content = body.content.trim();

    if (content.length < 1 || content.length > 500) {
      return NextResponse.json(
        { error: "Comments must contain 1–500 characters" },
        { status: 400 }
      );
    }

    const comment = await prisma.comment.create({
      data: {
        userId: access.userId,
        postId: access.postId,
        content,
      },
      select: {
        id: true,
        content: true,
        createdAt: true,
        user: {
          select: {
            id: true,
            username: true,
            displayName: true,
          },
        },
      },
    });

    return NextResponse.json(
      { comment },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create comment failed", error);
    return NextResponse.json(
      { error: "Unable to add comment" }, { status: 500 }
    );
  }
}

export async function DELETE(request: Request, context: Context) {
  const auth = await createSupabaseServerClient();
  const { data: { user }, error } = await auth.auth.getUser();
  if (error || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const commentId = new URL(request.url).searchParams.get("commentId");
  if (!commentId || commentId.length > 200) return NextResponse.json({ error: "Choose a comment." }, { status: 400 });
  const { postId } = await context.params;
  const removed = await prisma.comment.deleteMany({ where: { id: commentId, postId, userId: user.id } });
  return removed.count ? NextResponse.json({ deleted: true }) : NextResponse.json({ error: "Comment not found" }, { status: 404 });
}
