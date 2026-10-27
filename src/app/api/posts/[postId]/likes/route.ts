import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { canAccessPost } from "@/lib/post-access";
import { createSupabaseServerClient } from "@/lib/supabase/server-client";

type Context = {
  params: Promise<{ postId: string }>;
};

async function authorize(context: Context) {
  const auth = await createSupabaseServerClient();
  const { data: { user }, error } = await auth.auth.getUser();

  if (error || !user) return null;

  const { postId } = await context.params;
  const allowed = await canAccessPost(postId, user.id);

  if (!allowed) return { userId: user.id, postId, denied: true };

  return { userId: user.id, postId, denied: false };
}

export async function POST(_request: Request, context: Context) {
  try {
    const access = await authorize(context);

    if (!access) {
      return NextResponse.json(
        { error: "Unauthorized" }, { status: 401 }
      );
    }

    if (access.denied) {
      return NextResponse.json(
        { error: "Post not found" }, { status: 404 }
      );
    }

    // Prevent duplicate likes, even with repeated requests.
    await prisma.like.upsert({
      where: {
        userId_postId: {
          userId: access.userId,
          postId: access.postId,
        },
      },
      update: {},
      create: {
        userId: access.userId,
        postId: access.postId,
      },
    });

    const count = await prisma.like.count({
      where: { postId: access.postId },
    });

    return NextResponse.json({
      liked: true,
      likeCount: count,
    });
  } catch (error) {
    console.error("Like failed", error);
    return NextResponse.json(
      { error: "Unable to like post" }, { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: Context) {
  try {
    const access = await authorize(context);

    if (!access) {
      return NextResponse.json(
        { error: "Unauthorized" }, { status: 401 }
      );
    }

    if (access.denied) {
      return NextResponse.json(
        { error: "Post not found" }, { status: 404 }
      );
    }

    await prisma.like.deleteMany({
      where: {
        userId: access.userId,
        postId: access.postId,
      },
    });

    const count = await prisma.like.count({
      where: { postId: access.postId },
    });

    return NextResponse.json({
      liked: false,
      likeCount: count,
    });
  } catch (error) {
    console.error("Unlike failed", error);
    return NextResponse.json(
      { error: "Unable to unlike post" }, { status: 500 }
    );
  }
}