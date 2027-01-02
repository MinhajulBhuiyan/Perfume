// How the operator panel reads its product list. Saving a product is in ./product-store.ts, the shop's side in ./shop-store.ts.
import type { Product } from "./products.ts";

export type Query = {
  q?: string; // name, brand, family or note
  brand?: string;
  family?: string; // main or second family
  page?: number; // from 1
  perPage?: number; // at most 100
};

export type Found = {
  products: Product[];
  total: number; // of all pages
  problems: string[]; // rows that were skipped because they are not valid
};

export type Lists = { brands: string[]; families: string[]; inactive: string[] }; // inactive: brands whose products the shop hides

export interface Catalog {
  find(query: Query): Promise<Found>;
  lists(): Promise<Lists>;
  setVisible(id: string, visible: boolean): Promise<void>;
  remove(id: string): Promise<void>;
}
