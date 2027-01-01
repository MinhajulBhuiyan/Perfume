// The only way either app reads or writes products. To change storage,
// write another implementation of Catalog and return it from ./server.ts.
import type { Product } from "./products.ts";

export type Query = {
  q?: string; // name, brand, family or note
  brand?: string;
  category?: string;
  families?: string[]; // main or second family
  maxPrice?: number; // of the smallest size
  hasFamily?: boolean; // only products with a scent family
  ids?: string[];
  slugs?: string[];
  exclude?: string; // a slug to leave out
  sort?: "featured" | "newest" | "low" | "high";
  page?: number; // from 1
  perPage?: number; // at most 100
};

export type Found = {
  products: Product[];
  total: number; // of all pages
  problems: string[]; // rows that were skipped because they are not valid
};

/** The store gets only brands and categories that have a product to show; the panel gets all. */
export type Lists = {
  brands: string[];
  categories: string[];
  families: string[];
  orvel: string[]; // the families that are words in the home page's oval section
};

export interface Catalog {
  find(query: Query): Promise<Found>;
  lists(): Promise<Lists>;
  create(product: Product): Promise<void>;
  update(product: Product): Promise<void>;
  setVisible(id: string, visible: boolean): Promise<void>;
  remove(id: string): Promise<void>;
}
