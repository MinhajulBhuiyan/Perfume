// Server only. Importing this from browser code fails the build.
import "server-only";
import type { Catalog } from "./catalog.ts";
import { builtInProducts, type Product } from "./products.ts";
import { sheetCatalog } from "./sheets.ts";

export type { Catalog, CatalogList } from "./catalog.ts";

/** For the operator panel: reads and writes, never cached. */
export const adminCatalog: Catalog = sheetCatalog({ write: true });

// For the store. A change shows within 30 seconds, and one server asks Google at most 3 times a minute.
const KEEP_FOR = 20_000;
type StoreData = { products: Product[]; live: boolean }; // live: false means built-in data
type Cache = { at: number; data?: StoreData; pending?: Promise<StoreData> };

const reader = sheetCatalog({ timeout: 4000 });
const cache: Cache = ((globalThis as { perfumeCache?: Cache }).perfumeCache ??= { at: 0 });

export function storeCatalog(): Promise<StoreData> {
  if (cache.data && Date.now() - cache.at < KEEP_FOR) return Promise.resolve(cache.data);
  return (cache.pending ??= reader
    .list()
    .then(({ products, problems }): StoreData => {
      for (const problem of problems) console.warn(`Skipped. ${problem}`);
      return { products: products.filter((p) => p.visible), live: true };
    })
    .catch((error: unknown): StoreData => {
      console.warn(`Could not read the Google Sheet: ${error instanceof Error ? error.message : "unknown error"}`);
      // Keep what was last read; use the built-in products only if nothing ever was.
      return cache.data ?? { products: builtInProducts, live: false };
    })
    .then((data) => {
      Object.assign(cache, { data, at: Date.now(), pending: undefined });
      return data;
    }));
}
