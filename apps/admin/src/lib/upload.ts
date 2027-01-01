import { startPhotoUpload } from "./actions";

/** Shrinks a photo to at most 1500 px and re-saves it, so the store stays quick. */
async function shrink(file: File) {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1500 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  // Browsers that cannot write WebP give a PNG instead.
  return new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail()), "image/webp", 0.85));
}

/** Sends one picture to storage and gives its link, or a message. For use in the browser. */
export async function uploadPhoto(file: File): Promise<{ link: string } | { error: string }> {
  let blob: Blob;
  try {
    blob = await shrink(file);
  } catch {
    return { error: "That file could not be read as a photo." };
  }
  try {
    const target = await startPhotoUpload(blob.type);
    if ("error" in target) return { error: target.error! };
    const res = await fetch(target.uploadUrl, { method: "PUT", headers: { "content-type": blob.type }, body: blob });
    return res.ok ? { link: target.publicUrl } : { error: "The photo could not be uploaded. Try again." };
  } catch {
    return { error: "The photo could not be uploaded. Try again." };
  }
}
