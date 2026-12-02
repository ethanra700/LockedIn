import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatRecordType } from "@/lib/pr-rules";

// fetch user's PR history with optional filters
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const params = new URL(request.url).searchParams;
  const exerciseId = params.get("exerciseId") || undefined;
  const recordType = params.get("recordType") || undefined;

  const records = await prisma.personalRecord.findMany({
    where: {
      userId: user.id,
      ...(exerciseId ? { exerciseId } : {}),
      ...(recordType === "REP_BASED"
        ? { recordType: { startsWith: "REP_PR_" } }
        : recordType
          ? { recordType }
          : {}),
    },
    orderBy: [{ achievedAt: "desc" }, { value: "desc" }],
    include: {
      exercise: { select: { id: true, name: true } },
      workout: { select: { id: true, title: true } },
    },
  });

  const history = records.map((r) => ({
    ...r,
    recordLabel: formatRecordType(r.recordType),
  }));

  return NextResponse.json({ history });
}
