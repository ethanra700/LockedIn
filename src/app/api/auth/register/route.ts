import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createSupabaseServerClient } from "@/lib/supabase/server-client";

// POST /api/auth/register
// The frontend info: { email, username, password, displayName? }
export async function POST(request: Request) {
  const body = await request.json();  //get info from front
  const email = body.email;
  const username = body.username;
  const password = body.password;
  const displayName = body.displayName;

  // Step 2: Make sure the required fields are there.
  if (!email || !username || !password) {
    return NextResponse.json(
      { error: "email, username and password are required" },
      { status: 400 }, // 400 = the request was bad
    );
  }

  //Convert to lowercase for comparison
  const cleanEmail = email.toLowerCase();
  const cleanUsername = username.toLowerCase();


  //Check that username/email isn't already used.
  const existingUser = await prisma.user.findFirst({
    where: {
      OR: [{ email: cleanEmail }, { username: cleanUsername }],
    },
  });

  if (existingUser) {
    return NextResponse.json(
      { error: "Email or username already taken" },
      { status: 409 },
    );
  }

  // Create login
  const supabase = await createSupabaseServerClient();
  const result = await supabase.auth.signUp({
    email: cleanEmail,
    password: password,
  });

    // Check password has length of 8 or greater
  if (typeof password !== "string" || password.length < 8) {
    return NextResponse.json(
      { error: "Password must be at least 8 characters" },
      { status: 400 },
    );
  }


  //check if password has at least one symbol
  const hasSymbol = /[^A-Za-z0-9]/.test(password);
  if (!hasSymbol) {
    return NextResponse.json(
      { error: "Password must include at least one symbol (like ! @ # $)" },
      { status: 400 },
    );
  }

  // Create login
  const supabase = await createSupabaseServerClient();
  const result = await supabase.auth.signUp({
    email: cleanEmail,
    password: password,
  });

  

  // Error for password limitation
  if (result.error) {
    return NextResponse.json(
      { error: result.error.message },
      { status: result.error.status || 400 },
    );
  }

  const supabaseUser = result.data.user;
  if (!supabaseUser) {
    return NextResponse.json({ error: "Sign up failed" }, { status: 500 });
  }

  //Save the profile to database.
  const profile = await prisma.user.create({
    data: {
      id: supabaseUser.id,
      email: cleanEmail,
      username: cleanUsername,
      displayName: displayName,
    },
  });

  const needsEmailConfirmation = result.data.session === null;

  return NextResponse.json(
    { user: profile, needsEmailConfirmation: needsEmailConfirmation },
    { status: 201 }, // 201 = created
  );
}
