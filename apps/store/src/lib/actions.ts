"use server";
// What the browser may ask for. Only published products can ever come back.
import { shopCompare, shopFind } from "@perfume/shared/server";
import { MOST } from "@/data/products";
import { askTwice } from "./ask";
import { quickSearch } from "./catalog";
import { main } from "./parts";

const text = (v: unknown) => (typeof v === "string" ? v.slice(0, 200) : "");

/** For the search box: four products, how many matched, and brands, families, notes and places to go to. */
export async function searchShop(query: string) {
  return main("search box, the products", quickSearch(text(query)));
}

/** These products with today's prices and stock: for the bag, and for what was viewed before. Never from the memory. */
export async function productsNow(slugs: string[]) {
  const wanted = Array.isArray(slugs) ? slugs.map(text).filter(Boolean).slice(0, 100) : [];
  if (!wanted.length) return [];
  // Not in turn with the pages: the bag does not wait for them.
  try {
    return (await askTwice(() => shopFind({ slugs: wanted, perPage: 100 }))).products;
  } catch (error) {
    // An error and not an empty list: the bag must not think that its products are gone. It asks again by itself.
    console.error(`[shop] NOT READ: today's prices and stock, for the bag or recently viewed. Reason: ${error instanceof Error ? error.message : "unknown error"}`);
    throw error;
  }
}

/** These products side by side, with today's prices. Never from the memory. */
export async function compareNow(slugs: string[]) {
  const wanted = Array.isArray(slugs) ? slugs.map(text).filter(Boolean).slice(0, MOST) : [];
  if (!wanted.length) return [];
  return main("comparison", askTwice(() => shopCompare(wanted)));
}
