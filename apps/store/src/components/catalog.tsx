"use client";

import { createContext, useContext } from "react";
import type { Product } from "@/data/products";

type Catalog = { products: Product[]; live: boolean };

const CatalogContext = createContext<Catalog>({ products: [], live: false });

export const CatalogProvider = ({ children, ...value }: Catalog & { children: React.ReactNode }) => (
  <CatalogContext value={value}>{children}</CatalogContext>
);

/** The visible products, as last read by the server. */
export const useCatalog = () => useContext(CatalogContext);
