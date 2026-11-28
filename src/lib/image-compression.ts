
import "server-only";
import sharp from "sharp";

export async function compressWorkoutPhoto(input: Buffer) {
  const metadata = await sharp(input).metadata();

  if (!["jpeg", "png", "webp"].includes(metadata.format ?? "")) {
    throw new Error("Unsupported image format");
  }

  const compressed = await sharp(input)
    .rotate()
    .resize({
      width: 1600,
      height: 1600,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 80, effort: 4 })
    .toBuffer();

  return {
    buffer: compressed,
    originalBytes: input.length,
    compressedBytes: compressed.length,
  };
}

// Resize a profile image to a square-friendly 512-pixel web image.
export async function compressProfileImage(input: Buffer) {
  const metadata = await sharp(input).metadata();

  if (!["jpeg", "png", "webp"].includes(metadata.format ?? "")) {
    throw new Error("Unsupported image format");
  }

  const compressed = await sharp(input)
    .rotate()
    .resize({
      width: 512,
      height: 512,
      fit: "cover",
      position: "centre",
    })
    .webp({ quality: 82, effort: 4 })
    .toBuffer();

  return {
    buffer: compressed,
    originalBytes: input.length,
    compressedBytes: compressed.length,
  };
}
