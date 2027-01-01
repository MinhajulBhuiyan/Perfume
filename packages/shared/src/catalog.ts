// The only way either app reads or writes products. To move to a database,
// write another implementation of Catalog and return it from ./server.ts.
import type { Product } from "./products.ts";

export type CatalogList = {
  products: Product[]; // in display order
  problems: string[]; // rows that were skipped because they are not valid
};

export interface Catalog {
  list(): Promise<CatalogList>;
  create(product: Product): Promise<void>;
  update(product: Product): Promise<void>;
  setVisible(id: string, visible: boolean): Promise<void>;
  remove(id: string): Promise<void>;
}
