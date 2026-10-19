import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

//Get current user who is logged in
export async function GET() {
  const user = await getCurrentUser();

  //If no one is logged in
  if (!user) {
    return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  }

  return NextResponse.json({ user: user });
}
