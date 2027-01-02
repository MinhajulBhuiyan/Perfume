// What only the store needs on top of the shared product data. Products come from Supabase, a page at a time.
import type { Product } from "@perfume/shared";

export { allNotes, canBuy, categoryLabel, categoryName, GENDER, inStock, mainSize, maxQty, sizeLabel, money, whyNot, type Product, type Size } from "@perfume/shared";

/** Product photos are shown as they are, without resizing. */
export const isRemote = (src: string) => src.startsWith("https://");

/** The name without the brand and size, which are shown next to it. "Afnan 9 PM – 100ml" is "9 PM". */
export function shortName(p: Product) {
  let name = p.name;
  if (p.brand && name.toLowerCase().startsWith(`${p.brand.toLowerCase()} `)) name = name.slice(p.brand.length).replace(/^[\s–-]+/, "");
  if (p.sizes.length === 1) {
    const { ml, units } = p.sizes[0];
    const size = units > 1 ? `${units}\\s?[×x]\\s?${ml}` : `${ml}`;
    name = name.replace(new RegExp(`[\\s–-]*\\b${size}\\s?ml$`, "i"), "");
  }
  return name.length > 1 ? name : p.name;
}

/** How many perfumes can be compared. */
export const MOST = 4;

/** What a picture of a product shows, in words. place: which one of several it is, such as "2 of 4". */
export function photoText(p: Product, place = "") {
  const by = p.brand && !p.name.toLowerCase().includes(p.brand.toLowerCase()) ? ` by ${p.brand}` : "";
  return `${p.name}${by}${place && `, picture ${place}`}`;
}

/** Said beside a size that is out of stock but can still be ordered. */
export const BACKORDER = "Out of stock, but you can still order it";

/** What the price of a pack covers, such as "whole pack of 12". Empty for a single bottle. */
export const packName = (p: Product, { units = 1 }: { units?: number }) =>
  units < 2 ? "" : /gift/i.test(p.name) ? "whole gift set" : /\bbox\b/i.test(p.name) ? `whole box of ${units}` : `whole pack of ${units}`;
