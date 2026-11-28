import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createSupabaseServerClient } from "@/lib/supabase/server-client";

//Frontend sends one or more profile fields to update.
export async function PATCH(request: Request) {
  try {
    //Only logged-in user can edit profile.
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    //Read the request body and handle invalid JSON.
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }
    //Validate that the request body is a JSON object.
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { error: "Request body must be a JSON object" },
        { status: 400 },
      );
    }

    //Validate and sanitize each editable profile field.
    const input = body as Record<string, unknown>;
    const data: {
      displayName?: string | null;
      bio?: string | null;
      privacy?: "PUBLIC" | "FRIENDS" | "PRIVATE";
      username?: string;
      email?: string;
    } = {};
    let emailChangePending = false;

    //Display name can be a string or null to remove it.
    if ("displayName" in input) {
      if (input.displayName !== null && typeof input.displayName !== "string") {
        return NextResponse.json(
          { error: "Display name must be a string or null" },
          { status: 400 },
        );
      }

      const displayName =
        input.displayName === null
          ? null
          : input.displayName.trim() || null;

      if (displayName !== null && displayName.length > 80) {
        return NextResponse.json(
          { error: "Display name must be 80 characters or fewer" },
          { status: 400 },
        );
      }

      data.displayName = displayName;
    }

    // Bio can be a string or null to remove it.
    if ("bio" in input) {
      if (input.bio !== null && typeof input.bio !== "string") {
        return NextResponse.json(
          { error: "Bio must be a string or null" },
          { status: 400 },
        );
      }

      //Trim the bio and set it to null if it's empty.
      const bio = input.bio === null ? null : input.bio.trim() || null;

      if (bio !== null && bio.length > 160) {
        return NextResponse.json(
          { error: "Bio must be 160 characters or fewer" },
          { status: 400 },
        );
      }

      data.bio = bio;
    }

    // Privacy must match one of the values in the Prisma enum.
    if ("privacy" in input) {
      if (
        input.privacy !== "PUBLIC" &&
        input.privacy !== "FRIENDS" &&
        input.privacy !== "PRIVATE"
      ) {
        return NextResponse.json(
          { error: "Privacy must be PUBLIC, FRIENDS, or PRIVATE" },
          { status: 400 },
        );
      }

      data.privacy = input.privacy;
    }

    // Usernames are lowercased and must not be used by another account.
    if ("username" in input) {
      if (typeof input.username !== "string") {
        return NextResponse.json(
          { error: "Username must be a string" },
          { status: 400 },
        );
      }

      //Trim and lowercase the username, and validate its length and characters.
      const cleanUsername = input.username.trim().toLowerCase();
      if (
        cleanUsername.length < 3 ||
        cleanUsername.length > 20 ||
        !/^[a-z0-9_]+$/.test(cleanUsername)
      ) {
        return NextResponse.json(
          { error: "Username must be 3-20 characters and contain only letters, numbers, or underscores" },
          { status: 400 },
        );
      }

      if (cleanUsername !== user.username) {
        const existingUser = await prisma.user.findUnique({
          where: { username: cleanUsername },
          select: { id: true },
        });

        if (existingUser) {
          return NextResponse.json(
            { error: "Username is already taken" },
            { status: 409 },
          );
        }
      }

      data.username = cleanUsername;
    }

    // Password changes are handled by Supabase, not the User table.
    const supabase = await createSupabaseServerClient();
    let updatedPassword = false;

    // Password must be at least 8 characters and include at least one symbol.
    if ("password" in input) {
      if (typeof input.password !== "string" || input.password.length < 8) {
        return NextResponse.json(
          { error: "Password must be at least 8 characters" },
          { status: 400 },
        );
      }
      if (!/[^A-Za-z0-9]/.test(input.password)) {
        return NextResponse.json(
          { error: "Password must include at least one symbol" },
          { status: 400 },
        );
      }

      //Update the password using Supabase's auth API.
      const passwordResult = await supabase.auth.updateUser({
        password: input.password,
      });
      if (passwordResult.error) {
        return NextResponse.json(
          { error: passwordResult.error.message },
          { status: 400 },
        );
      }
      updatedPassword = true;
    }

    //Email changes may require confirmation before Supabase updates it.
    if ("email" in input) {
      if (typeof input.email !== "string") {
        return NextResponse.json(
          { error: "Email must be a string" },
          { status: 400 },
        );
      }

      const cleanEmail = input.email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return NextResponse.json(
          { error: "Invalid email address" },
          { status: 400 },
        );
      }

      if (cleanEmail !== user.email) {
        const existingUser = await prisma.user.findUnique({
          where: { email: cleanEmail },
          select: { id: true },
        });
        if (existingUser) {
          return NextResponse.json(
            { error: "Email is already taken" },
            { status: 409 },
          );
        }

        const emailResult = await supabase.auth.updateUser({
          email: cleanEmail,
        });
        if (emailResult.error) {
          return NextResponse.json(
            { error: emailResult.error.message },
            { status: 400 },
          );
        }

        if (emailResult.data.user?.email?.toLowerCase() === cleanEmail) {
          data.email = cleanEmail;
        } else {
          emailChangePending = true;
        }
      }
    }

    //If no editable profile fields were provided, return an error.
    if (
      Object.keys(data).length === 0 &&
      !updatedPassword &&
      !emailChangePending
    ) {
      return NextResponse.json(
        { error: "No editable profile fields provided" },
        { status: 400 },
      );
    }

    // Update the database with only the allowed profile fields.
    const updatedUser =
      Object.keys(data).length > 0
        ? await prisma.user.update({
            where: { id: user.id },
            data,
          })
        : user;

    return NextResponse.json({
      user: updatedUser,
      passwordUpdated: updatedPassword,
      emailChangePending,
    });
  } catch (error) {
    console.error("Profile update failed", error);
    return NextResponse.json(
      { error: "Unable to update profile" },
      { status: 500 },
    );
  }
}
