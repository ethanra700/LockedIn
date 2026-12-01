import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
export async function GET(request: Request) {
  if (!await getCurrentUser()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const query = (new URL(request.url).searchParams.get("query") ?? "").trim().slice(0,80);
  const exercises = await prisma.exercise.findMany({ where: query ? { name: { contains: query, mode: "insensitive" } } : {}, orderBy: { name: "asc" }, take: 100, select: { id: true, name: true, category: true } });
  return NextResponse.json({ exercises });
}
