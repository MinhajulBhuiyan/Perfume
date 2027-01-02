// What an uploaded picture really is. Read from the file itself: its name and what the browser says can be wrong.

/**
 * side: the longest side it is made smaller to. width: the least it needs after that, in pixels.
 * shape: wide is wider than high, tall is higher than wide.
 */
export const PICTURES = {
  photo: { side: 1500, width: 1, shape: "" },
  hero_wide: { side: 2600, width: 1600, shape: "wide" },
  hero_tall: { side: 2400, width: 800, shape: "tall" },
  banner_wide: { side: 2400, width: 1200, shape: "wide" },
  banner_tall: { side: 1600, width: 700, shape: "" },
  category: { side: 1000, width: 500, shape: "" },
} as const;
export type PictureKind = keyof typeof PICTURES;
export const isPictureKind = (v: unknown): v is PictureKind => typeof v === "string" && Object.hasOwn(PICTURES, v);

export const MAX_FILE = 15_000_000; // what may be chosen
export const MAX_SENT = 4_000_000; // what is left after making it smaller; the host takes at most 4.5 MB

/** What is wrong with a picture of this size for this place. Empty when it fits. */
export function sizeProblem(kind: PictureKind, width: number, height: number): string {
  const { width: least, shape } = PICTURES[kind];
  if (shape === "wide" && width <= height) return "This picture is not wide. Choose one that is wider than it is high.";
  if (shape === "tall" && height <= width) return "This picture is not tall. Choose one that is higher than it is wide.";
  if (width < least) return `This picture is too small: it is ${width} pixels wide and needs at least ${least}.`;
  return "";
}

type Read = { type: "webp" | "jpg" | "png"; mime: string; width: number; height: number };
const word = (b: Uint8Array, at: number) => String.fromCharCode(...b.subarray(at, at + 4));

/** The kind and size of a picture. Undefined when it is not a whole JPG, PNG or WebP, or when something else is stuck behind it. */
export function readPicture(b: Uint8Array): Read | undefined {
  if (b.length < 40) return;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const found = (type: Read["type"], width: number, height: number): Read | undefined =>
    width > 0 && height > 0 && width <= 20_000 && height <= 20_000 ? { type, mime: `image/${type === "jpg" ? "jpeg" : type}`, width, height } : undefined;

  if (v.getUint32(0) === 0x89504e47 && v.getUint32(4) === 0x0d0a1a0a && word(b, 12) === "IHDR")
    return word(b, b.length - 8) === "IEND" ? found("png", v.getUint32(16), v.getUint32(20)) : undefined;

  if (word(b, 0) === "RIFF" && word(b, 8) === "WEBP") {
    if (v.getUint32(4, true) + 8 !== b.length) return;
    const three = (at: number) => b[at] | (b[at + 1] << 8) | (b[at + 2] << 16);
    const bits = v.getUint32(21, true);
    switch (word(b, 12)) {
      case "VP8 ": return found("webp", v.getUint16(26, true) & 0x3fff, v.getUint16(28, true) & 0x3fff);
      case "VP8L": return found("webp", (bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1);
      case "VP8X": return found("webp", three(24) + 1, three(27) + 1);
    }
    return;
  }

  if (v.getUint16(0) === 0xffd8 && v.getUint16(b.length - 2) === 0xffd9)
    for (let at = 2; at + 9 < b.length && b[at] === 0xff; at += 2 + v.getUint16(at + 2)) {
      const mark = b[at + 1];
      if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark)) return found("jpg", v.getUint16(at + 7), v.getUint16(at + 5));
      if (mark === 0xda) return; // the picture itself: its size comes before it
    }
}
