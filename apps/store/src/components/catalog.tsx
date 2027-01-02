"use client";

import { createContext, useContext } from "react";
import type { Limits } from "@/lib/cart";

type Catalog = {
  name: string; // of the shop
  brands: number; // how many brands it sells
  categories: string[];
  total: number; // how many products the shop sells
  selling: boolean; // checkout is open
  limits?: Limits; // what fits in one parcel
  accounts: boolean; // customers can have an account
};

const CatalogContext = createContext<Catalog>({ name: "", brands: 0, categories: [], total: 0, selling: false, accounts: false });

export const CatalogProvider = ({ children, ...value }: Catalog & { children: React.ReactNode }) => (
  <CatalogContext value={value}>{children}</CatalogContext>
);

export const useCatalog = () => useContext(CatalogContext);
