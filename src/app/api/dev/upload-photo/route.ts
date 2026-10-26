
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { compressWorkoutPhoto } from "@/lib/image-compression";
import {
  getSupabaseStorage,
  PHOTO_BUCKET,
} from "@/lib/supabase-storage";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

export async function POST(request: NextRequest) {
  // Never allow this testing endpoint in production.
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json(
      { error: "Not available" },
      { status: 404 },
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("photo");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "A photo is required" },
        { status: 400 },
      );
    }

    if (file.size === 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "Photo must be between 1 byte and 10 MB" },
        { status: 400 },
      );
    }

    const bytes = Buffer.from(await file.arrayBuffer());

    let compressed;
    try {
      compressed = await compressWorkoutPhoto(bytes);
    } catch {
      return NextResponse.json(
        { error: "Invalid or unsupported image" },
        { status: 400 },
      );
    }

    const storageKey = `testing/${randomUUID()}.webp`;
    const supabase = getSupabaseStorage();

    const { error } = await supabase.storage
      .from(PHOTO_BUCKET)
      .upload(storageKey, compressed.buffer, {
        contentType: "image/webp",
        upsert: false,
      });

    if (error) {
      console.error("Photo upload failed:", error.message);
      return NextResponse.json(
        { error: "Unable to store photo" },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      storageKey,
      originalBytes: compressed.originalBytes,
      compressedBytes: compressed.compressedBytes,
    });
  } catch (error) {
    console.error("Upload processing failed", error);
    return NextResponse.json(
      { error: "Upload failed" },
      { status: 500 },
    );
  }
}
