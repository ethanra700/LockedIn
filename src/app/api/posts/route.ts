import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Please log in." }, { status: 401 });

    const body = await request.json().catch(() => null);
    const caption = typeof body?.caption === "string" ? body.caption.trim() : "";
    if (!caption || caption.length > 2000) {
      return NextResponse.json({ error: "Write a post between 1 and 2,000 characters." }, { status: 400 });
    }

    const post = await prisma.post.create({ data: { userId: user.id, caption } });
    return NextResponse.json({ post }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Unable to share your post. Please try again." }, { status: 500 });
  }
}
