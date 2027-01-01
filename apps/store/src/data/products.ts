// Product data is shared with the operator panel: edit it in packages/shared/src/products.ts.
// This file passes it on and adds what only the store needs: its images.
// Each perfume has ONE bottle photo, public/images/products/<slug>.webp, used everywhere.
// The current ones are unlicensed SAMPLES: replace them before the site goes live.
import type { Family, Product } from "@perfume/shared";

export * from "@perfume/shared";

export const familyImage = (f: Family) => `/images/mood/${f.toLowerCase()}.jpg`;
export const productImage = (p: { slug: string }) => `/images/products/${p.slug}.webp`;
export const noteImage = (p: { slug: string }) => `/images/notes/${p.slug}.webp`;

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
export const photoFrame = (p: Product) => {
  const [zoom, x, y, tint] = (!p.ownPhoto && samples[p.slug]) || [1, 0, 0, undefined];
  return { transform: `translate(${x * 100}%, ${y * 100}%) scale(${zoom})`, tint };
};
