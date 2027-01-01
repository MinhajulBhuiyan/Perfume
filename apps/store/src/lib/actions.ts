"use server";
// What the browser may ask for. Only published products can ever come back.
import { shopFind } from "@perfume/shared/server";

const text = (v: unknown) => (typeof v === "string" ? v.slice(0, 200) : "");

/** For the search box: four products and how many matched. */
export async function searchShop(query: string) {
  return shopFind({ q: text(query), sort: "newest", perPage: 4 });
}

/** The products that are in the customer's bag, with today's prices and stock. */
export async function bagProducts(slugs: string[]) {
  const wanted = Array.isArray(slugs) ? slugs.map(text).filter(Boolean).slice(0, 100) : [];
  return wanted.length ? (await shopFind({ slugs: wanted, perPage: 100 })).products : [];
}
