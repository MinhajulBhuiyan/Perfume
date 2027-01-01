// Every product read from or written to storage goes through parseProduct.
import type { Product, Size } from "./products.ts";

export type Errors = Record<string, string>;
export type Parsed = { ok: true; product: Product } | { ok: false; errors: Errors };

const text = (v: unknown) =>
  (typeof v === "string" || typeof v === "number" ? String(v) : "").replace(/[\u0000-\u001f\u007f]/g, " ").trim();

/** A longer text may have line breaks. */
const long = (v: unknown) => (typeof v === "string" ? v : "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim();

const bool = (v: unknown, fallback: boolean) => {
  if (typeof v === "boolean") return v;
  const t = text(v).toUpperCase();
  return t === "TRUE" ? true : t === "FALSE" ? false : t === "" ? fallback : null;
};

const num = (v: unknown) => (typeof v === "number" ? v : /^\d+(\.\d+)?$/.test(text(v)) ? Number(text(v)) : NaN);

export const isPhoto = (v: string) => {
  if (v.length > 500 || /\s/.test(v)) return false;
  try {
    return new URL(v).protocol === "https:";
  } catch {
    return false;
  }
};

/** fewestSizes: 0 for the shop, where every size of a product can be switched off. */
export function parseProduct(input: Record<string, unknown>, fewestSizes = 1): Parsed {
  const errors: Errors = {};

  const required = (key: string, label: string, max: number, optional = false, read = text) => {
    const v = read(input[key]);
    if (!v && !optional) errors[key] = `${label} is required.`;
    else if (v.length > max) errors[key] = `${label} can be at most ${max} characters.`;
    return v;
  };

  const id = text(input.id);
  const slug = text(input.slug);
  for (const [key, v] of [["id", id], ["slug", slug]] as const) {
    if (!/^[a-z0-9-]{1,200}$/.test(v)) errors[key] = `${key} must be 1 to 200 small letters, numbers or hyphens.`;
  }

  const name = required("name", "Name", 150);
  const family = required("family", "Family", 60, true);
  const secondFamily = text(input.secondFamily);
  const line = required("line", "Tagline", 100, true);
  const description = required("description", "Description", 2000, true, long);
  const howToWear = required("howToWear", "How to wear it", 400, true, long);

  const notes = (key: string, label: string) => {
    const raw = input[key];
    const list = (Array.isArray(raw) ? raw.map(text) : text(raw).split(",").map((n) => n.trim())).filter(Boolean);
    if (list.length > 8) errors[key] = `At most 8 ${label} notes.`;
    else if (list.some((n) => n.length > 40 || n.includes(","))) errors[key] = `Each ${label} note can be at most 40 characters.`;
    return list;
  };
  const top = notes("top", "top");
  const heart = notes("heart", "heart");
  const base = notes("base", "base");

  const image = text(input.image);
  if (!isPhoto(image)) errors.image = "Upload a photo, or paste a link that starts with https://";
  const notesImage = text(input.notesImage);
  if (notesImage && !isPhoto(notesImage)) errors.notesImage = "Leave empty, upload a photo, or paste an https:// link.";

  const rawSizes = Array.isArray(input.sizes) ? (input.sizes as Record<string, unknown>[]) : [];
  if (rawSizes.length < fewestSizes || rawSizes.length > 6) errors.sizes = "Give between 1 and 6 sizes.";
  const sizes: Size[] = rawSizes.map((s, i) => {
    const ml = num(s?.ml);
    const price = num(s?.price);
    const units = text(s?.units) === "" ? 1 : num(s?.units);
    // Left empty: in stock, number not known.
    const stock = s?.stock === null || text(s?.stock) === "" ? null : num(s?.stock);
    if (!Number.isInteger(ml) || ml < 1 || ml > 1000) errors[`size${i}`] = "Size must be a whole number of ml, 1 to 1000.";
    else if (!(price > 0 && price <= 10000 && Math.abs(price * 100 - Math.round(price * 100)) < 1e-6)) errors[`size${i}`] = "Price must be above 0, with at most 2 decimals.";
    else if (stock !== null && (!Number.isInteger(stock) || stock < 0 || stock > 100000)) errors[`size${i}`] = "Stock must be empty, or a whole number, 0 or more.";
    else if (!Number.isInteger(units) || units < 1 || units > 1000) errors[`size${i}`] = "Bottles per pack must be a whole number.";
    const was = num(s?.was);
    const image = text(s?.image);
    return { ml, units, price, stock, was: was > price ? was : null, backorder: s?.backorder === true, discontinued: s?.discontinued === true, image: isPhoto(image) ? image : "" };
  });
  if (new Set(sizes.map((s) => `${s.ml}x${s.units}`)).size !== sizes.length) errors.sizes = "Each size can be listed only once.";
  sizes.sort((a, b) => a.ml - b.ml || a.units - b.units);

  const brand = required("brand", "Brand", 80, true);
  const list = (v: unknown) => (Array.isArray(v) ? v.map(text).filter(Boolean) : []);
  const categories = list(input.categories);
  const photos = list(input.photos).filter(isPhoto).slice(0, 12);

  const visible = bool(input.visible, false);
  const bestSeller = bool(input.bestSeller, false);
  for (const [key, v] of [["visible", visible], ["bestSeller", bestSeller]] as const) {
    if (v === null) errors[key] = `${key} must be TRUE or FALSE.`;
  }

  const addedOrder = text(input.addedOrder) === "" ? 0 : num(input.addedOrder);
  if (!Number.isInteger(addedOrder) || addedOrder < 0) errors.addedOrder = "Added order must be a whole number.";

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    product: {
      id, slug, name, brand, categories, photos, family, secondFamily, line, description, howToWear, notes: { top, heart, base }, sizes, image, notesImage,
      visible: visible!, bestSeller: bestSeller!, addedOrder, newArrival: input.newArrival === true, popular: input.popular === true,
    },
  };
}
