
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/db";
import { createSupabaseServerClient } from "@/lib/supabase/server-client";
import { getSupabaseStorage, PHOTO_BUCKET } from "@/lib/supabase-storage";
import { compressWorkoutPhoto } from "@/lib/image-compression";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

type Context = {
  params: Promise<{ workoutId: string }>;
};

export async function POST(
  request: NextRequest,
  { params }: Context
) {
  // Authenticate the user using their Supabase session.
  const authClient = await createSupabaseServerClient();
  const { data: { user }, error: authError } =
    await authClient.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  const { workoutId } = await params;

  // The workout must belong to this user.
  const workout = await prisma.workout.findFirst({
    where: {
      id: workoutId,
      userId: user.id,
    },
  });

  if (!workout) {
    return NextResponse.json(
      { error: "Workout not found" },
      { status: 404 }
    );
  }

  // The current schema treats stored workouts as completed.
  // If the team adds a completion status, validate it here.

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid form data" },
      { status: 400 }
    );
  }

  const file = formData.get("photo");

  if (!(file instanceof File) ||
      file.size === 0 ||
      file.size > MAX_FILE_SIZE) {
    return NextResponse.json(
      { error: "Photo must be between 1 byte and 10 MB" },
      { status: 400 }
    );
  }

  let compressed: Awaited<
    ReturnType<typeof compressWorkoutPhoto>
  >;

  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    compressed = await compressWorkoutPhoto(bytes);
  } catch {
    return NextResponse.json(
      { error: "Invalid or unsupported image" },
      { status: 400 }
    );
  }

  // Use user and workout identifiers to organize files.
  const storageKey =
    `users/${user.id}/workouts/${workoutId}/${randomUUID()}.webp`;

  const storage = getSupabaseStorage();

  const { error: uploadError } = await storage.storage
    .from(PHOTO_BUCKET)
    .upload(storageKey, compressed.buffer, {
      contentType: "image/webp",
      upsert: false,
    });

  if (uploadError) {
    console.error("Supabase upload failed", uploadError.message);
    return NextResponse.json(
      { error: "Unable to store photo" },
      { status: 500 }
    );
  }

  try {
    const photo = await prisma.workoutPhoto.create({
      data: {
        workoutId,
        storageKey,
        // Internal reference, not a public image URL.
        imageUrl: `supabase://${PHOTO_BUCKET}/${storageKey}`,
      },
    });

    return NextResponse.json({
      success: true,
      photo: {
        id: photo.id,
        workoutId: photo.workoutId,
        storageKey: photo.storageKey,
        createdAt: photo.createdAt,
      },
      originalBytes: compressed.originalBytes,
      compressedBytes: compressed.compressedBytes,
    }, { status: 201 });

  } catch (error) {
    // Remove the uploaded file if database saving fails.
    await storage.storage
      .from(PHOTO_BUCKET)
      .remove([storageKey]);

    console.error("Database photo save failed", error);

    return NextResponse.json(
      { error: "Unable to link photo to workout" },
      { status: 500 }
    );
  }
}