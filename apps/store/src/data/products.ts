// What only the store needs on top of the shared product data: images, framing, stand-ins.
// Live products come from the Google Sheet. Client components read them with useCatalog().
import { builtInProducts, type Family, type Product } from "@perfume/shared";

export { allNotes, families, fromPrice, money, searchProducts, type Family, type Product } from "@perfume/shared";

export const familyImage = (f: Family) => `/images/mood/${f.toLowerCase()}.jpg`;
export const productImage = (p: Product) => p.image;
export const noteImage = (p: Product) => p.notesImage || p.image;
/** A linked photo from another website is shown as it is, without resizing. */
export const isRemote = (src: string) => src.startsWith("https://");

/** Framing and background colour of each sample photo. [zoom, shift x, shift y, colour] */
const samples: Record<string, [number, number, number, string]> = {
  "amber-vigil": [1.1, 0, -0.01, "#e5cec6"],
  "rose-hour": [1.2, 0, -0.03, "#e8d0c8"],
  "cedar-letter": [1.16, 0.02, -0.06, "#e4c9c2"],
  "salt-meridian": [1.2, 0.02, -0.04, "#e4c9c2"],
  "velvet-oud": [1.2, -0.02, -0.05, "#e3c9c2"],
  "jasmine-atlas": [1.16, 0.04, 0, "#e5cbc3"],
  "fig-and-smoke": [1.2, 0, -0.02, "#e5cec6"],
  "first-frost": [1.2, 0, -0.02, "#e5cec5"],
};
// Framing belongs to the photo, so it follows the photo to whichever product uses it.
export const photoFrame = (p: Product) => {
  const photo = p.image.match(/^\/images\/products\/(.+)\.webp$/)?.[1] ?? "";
  const [zoom, x, y, tint] = (!p.ownPhoto && samples[photo]) || [1, 0, 0, undefined];
  return { transform: `translate(${x * 100}%, ${y * 100}%) scale(${zoom})`, tint };
};

/**
 * The perfumes a design asks for by name. If one is hidden or deleted, another from
 * the same family stands in, then any other. Fewer come back only if there are too few.
 */
export function standIns(products: Product[], slugs: string[]): Product[] {
  const used = new Set(slugs.filter((slug) => products.some((p) => p.slug === slug)));
  return slugs.flatMap((slug) => {
    const named = products.find((p) => p.slug === slug);
    if (named) return [named];
    const family = builtInProducts.find((p) => p.slug === slug)?.family;
    const other = products.find((p) => p.family === family && !used.has(p.slug)) ?? products.find((p) => !used.has(p.slug));
    if (!other) return [];
    used.add(other.slug);
    return [other];
  });
}
