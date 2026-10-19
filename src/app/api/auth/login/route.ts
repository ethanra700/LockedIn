import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createSupabaseServerClient } from "@/lib/supabase/server-client";


function invalidLogin() {
  return NextResponse.json(
    { error: "Invalid email/username or password" },
    { status: 401 }, 
  );
}

// Logs a user in. Frontend sends: { identifier, password }
export async function POST(request: Request) {
  const body = await request.json();   //Read infor from Frontend

  let identifier = "";
  if (body.identifier) {
    identifier = String(body.identifier).toLowerCase();
  }

  let password = "";
  if (body.password) {
    password = String(body.password);
  }


  //Find user
  const profile = await prisma.user.findFirst({
    where: {
      OR: [{ email: identifier }, { username: identifier }],
    },
  });

  if (!profile) {
    return invalidLogin();
  }

  
  const supabase = await createSupabaseServerClient();
  const result = await supabase.auth.signInWithPassword({ 
    email: profile.email,
    password: password,
  });

  // Handle failed login.
  if (result.error) {
    const emailNotConfirmed =
      result.error.code === "email_not_confirmed" ||
      result.error.message.toLowerCase().includes("not confirmed");

    if (emailNotConfirmed) {
      return NextResponse.json(
        { error: "Please confirm your email first" },
        { status: 403 }, // 403 = recognized, but not allowed yet
      );
    }

    return invalidLogin();
  }

  return NextResponse.json({ user: profile });
}
