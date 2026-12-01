import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server-client";
export async function GET(request: Request) {
  const url = new URL(request.url); const code = url.searchParams.get("code");
  const next = url.searchParams.get("next");
  if (code) { const client = await createSupabaseServerClient(); const { error } = await client.auth.exchangeCodeForSession(code); if (!error) return NextResponse.redirect(new URL(next === "/reset-password" || next === "/onboarding" ? next : "/dashboard", url.origin)); }
  return NextResponse.redirect(new URL(next === "/reset-password" ? "/forgot-password?error=expired" : "/login?error=verification",url.origin));
}
