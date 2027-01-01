// Server only. Importing this from browser code fails the build.
import "server-only";
import type { Catalog, Lists, Query } from "./catalog.ts";
import type { Product } from "./products.ts";
import { supabaseCatalog } from "./supabase.ts";

export type { Catalog, Found, Lists, Query } from "./catalog.ts";
export { createPhotoUpload } from "./supabase.ts";
export { findStock, getProductForm, getProductOptions, lowSizes, saveProductForm, setStock } from "./product-store.ts";
export { findItems, getChoices, getItem, ListError, mergeNotes, notesToMerge, removeItem, saveItem } from "./list-store.ts";

/** For the operator panel: reads and writes. */
export const adminCatalog: Catalog = supabaseCatalog({ write: true });

const reader = supabaseCatalog({ timeout: 4000 });

/** For the store: only visible products (the database's access rules see to that). Throws when the database cannot be reached. */
export async function storeFind(query: Query): Promise<{ products: Product[]; total: number }> {
  const { products, total, problems } = await reader.find(query);
  for (const problem of problems) console.warn(`Skipped. ${problem}`);
  return { products, total };
}

export const storeLists = (): Promise<Lists> => reader.lists();
