import { MAX_FILE, MAX_SENT, PICTURES, sizeProblem, type PictureKind } from "@perfume/shared/picture";
import { savePicture } from "./actions";

const as = (canvas: HTMLCanvasElement, type: string) => new Promise<Blob>((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail()), type, 0.85));

/** Makes a photo smaller and saves it again, so the shop stays quick and nothing hidden in the file is kept. */
async function shrink(file: File, kind: PictureKind) {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, PICTURES[kind].side / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const problem = sizeProblem(kind, canvas.width, canvas.height);
  if (problem) return { problem };
  const pen = canvas.getContext("2d")!;
  pen.drawImage(image, 0, 0, canvas.width, canvas.height);
  // Browsers that cannot write WebP give a PNG instead: see-through, but large. A large one becomes a JPG on white.
  let blob = await as(canvas, "image/webp");
  if (blob.type !== "image/webp" && blob.size > 1_000_000) {
    pen.globalCompositeOperation = "destination-over";
    pen.fillStyle = "#fff";
    pen.fillRect(0, 0, canvas.width, canvas.height);
    blob = await as(canvas, "image/jpeg");
  }
  return { blob };
}

/** Sends one picture to the panel, which checks it and keeps it. Gives its link, or a message. For use in the browser. */
export async function uploadPhoto(file: File, kind: PictureKind = "photo"): Promise<{ link: string } | { error: string }> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return { error: "Choose a JPG, PNG or WebP photo." };
  if (file.size > MAX_FILE) return { error: `This file is too large: ${Math.round(file.size / 1_000_000)} MB. At most ${MAX_FILE / 1_000_000} MB.` };
  let made: Awaited<ReturnType<typeof shrink>>;
  try {
    made = await shrink(file, kind);
  } catch {
    return { error: "That file could not be read as a photo." };
  }
  if (!made.blob) return { error: made.problem };
  if (made.blob.size > MAX_SENT) return { error: "This picture is too large, also after making it smaller. Choose a smaller one." };
  try {
    const form = new FormData();
    form.set("file", made.blob);
    form.set("kind", kind);
    return await savePicture(form);
  } catch {
    return { error: "The photo could not be uploaded. Try again." };
  }
}
