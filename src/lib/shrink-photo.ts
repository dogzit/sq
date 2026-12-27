const MAX_SIDE = 1920;

/**
 * Make a photo smaller before it leaves the phone. Drawing it again also drops its hidden data,
 * such as where it was taken. Check the date of the original first: the copy no longer has one.
 * A photo that this browser cannot read is returned as it is, and the server shrinks it.
 */
export async function shrinkPhoto(file: File, maxSide = MAX_SIDE): Promise<Blob> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.85));
    return blob ?? file;
  } catch {
    return file;
  }
}
