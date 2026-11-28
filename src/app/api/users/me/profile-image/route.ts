import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { compressProfileImage } from "@/lib/image-compression";
import { getSupabaseStorage } from "@/lib/supabase-storage";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

//Frontend sends an image using a form field named "profileImage".
export async function POST(request: NextRequest) {
  try {
    //Only logged-in user can change profile image.
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    //Read the form data and handle invalid form data.
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
    }

    //Make sure uploaded file exists and is within the size limit.
    const file = formData.get("profileImage");
    if (
      !(file instanceof File) ||
      file.size === 0 ||
      file.size > MAX_FILE_SIZE
    ) {
      return NextResponse.json(
        { error: "Profile image must be between 1 byte and 10 MB" },
        { status: 400 },
      );
    }

    //Resize and convert image to a small WebP file.
    let compressed: Awaited<ReturnType<typeof compressProfileImage>>;
    try {
      const bytes = Buffer.from(await file.arrayBuffer());
      compressed = await compressProfileImage(bytes);
    } catch {
      return NextResponse.json(
        { error: "Invalid or unsupported image" },
        { status: 400 },
      );
    }

    //Use a separate folder and random name for each uploaded image.
    const bucket = process.env.SUPABASE_AVATAR_BUCKET ?? "avatars";
    const storageKey = `users/${user.id}/${randomUUID()}.webp`;
    const storage = getSupabaseStorage();

    //Upload the compressed image to Supabase storage.
    const { error: uploadError } = await storage.storage
      .from(bucket)
      .upload(storageKey, compressed.buffer, {
        contentType: "image/webp",
        upsert: false,
      });

    //If upload fails, return an error.
    if (uploadError) {
      console.error("Avatar upload failed", uploadError.message);
      return NextResponse.json(
        { error: "Unable to store profile image" },
        { status: 500 },
      );
    }

    //Get the public URL of the uploaded image.
    const { data: publicUrl } = storage.storage
      .from(bucket)
      .getPublicUrl(storageKey);

    //Save public image URL in user's database row.
    try {
      const oldProfileImage = user.profileImage;
      const updatedUser = await prisma.user.update({
        where: { id: user.id },
        data: { profileImage: publicUrl.publicUrl },
      });

      //If the user had a previous profile image stored in Supabase, delete it.
      if (
        oldProfileImage &&
        oldProfileImage.includes(`/storage/v1/object/public/${bucket}/`)
      ) {
        const oldKey = oldProfileImage.split(
          `/storage/v1/object/public/${bucket}/`,
        )[1];
        if (oldKey) {
          await storage.storage.from(bucket).remove([decodeURIComponent(oldKey)]);
        }
      }

      return NextResponse.json({
        user: updatedUser,
        originalBytes: compressed.originalBytes,
        compressedBytes: compressed.compressedBytes,
      }, { status: 200 });
    } catch (error) {
      await storage.storage.from(bucket).remove([storageKey]);
      console.error("Avatar database update failed", error);
      return NextResponse.json(
        { error: "Unable to link profile image" },
        { status: 500 },
      );
    }
  } catch (error) {
    console.error("Profile image update failed", error);
    return NextResponse.json(
      { error: "Unable to update profile image" },
      { status: 500 },
    );
  }
}

export async function DELETE() {
  try {
    //Only logged-in user can remove profile image.
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    //Remove the profile image from Supabase storage if it exists, and then update the user's database row to set profileImage to null.
    const bucket = process.env.SUPABASE_AVATAR_BUCKET ?? "avatars";
    if (user.profileImage) {
      const marker = `/storage/v1/object/public/${bucket}/`;
      if (user.profileImage.includes(marker)) {
        const oldKey = user.profileImage.split(marker)[1];
        if (oldKey) {
          const storage = getSupabaseStorage();
          await storage.storage
            .from(bucket)
            .remove([decodeURIComponent(oldKey)]);
        }
      }
    }
    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { profileImage: null },
    });

    return NextResponse.json({ user: updatedUser });
  } catch (error) {
    console.error("Profile image removal failed", error);
    return NextResponse.json(
      { error: "Unable to remove profile image" },
      { status: 500 },
    );
  }
}
