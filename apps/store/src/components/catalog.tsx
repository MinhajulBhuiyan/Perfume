"use client";

import { createContext, useContext } from "react";

type Catalog = {
  brands: number; // how many brands it sells
  categories: string[];
  total: number; // how many products the shop sells
  selling: boolean; // checkout is open
};

const CatalogContext = createContext<Catalog>({ brands: 0, categories: [], total: 0, selling: false });

export const CatalogProvider = ({ children, ...value }: Catalog & { children: React.ReactNode }) => (
  <CatalogContext value={value}>{children}</CatalogContext>
);

export const useCatalog = () => useContext(CatalogContext);
