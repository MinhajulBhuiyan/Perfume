"use server";
// What the browser may ask for. Only visible products can ever come back.
import { storeFind } from "@perfume/shared/server";

const text = (v: unknown) => (typeof v === "string" ? v.slice(0, 200) : "");

/** For the search box: four products and how many matched. */
export async function searchShop(query: string) {
  return storeFind({ q: text(query), sort: "newest", perPage: 4 });
}

/** The products that are in the customer's bag. */
export async function bagProducts(slugs: string[]) {
  const wanted = Array.isArray(slugs) ? slugs.map(text).filter(Boolean).slice(0, 100) : [];
  return wanted.length ? (await storeFind({ slugs: wanted, perPage: 100 })).products : [];
}
