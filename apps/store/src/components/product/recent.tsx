"use client";

import { useEffect, useState } from "react";
import type { Product } from "@/data/products";
import { productsNow } from "@/lib/actions";
import { ProductRow } from "./product-row";

const KEY = "sporshiya-recent";
const KEEP = 12;

/** The products this customer looked at before, newest first. The list stays in their own browser. */
export function RecentlyViewed({ slug }: { slug: string }) {
  const [products, setProducts] = useState<Product[]>([]);
  useEffect(() => {
    let before: string[] = [];
    try {
      const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
      if (Array.isArray(kept)) before = kept.filter((s): s is string => typeof s === "string" && s !== slug).slice(0, KEEP);
      localStorage.setItem(KEY, JSON.stringify([slug, ...before].slice(0, KEEP)));
    } catch {
      // The browser does not let us keep anything.
    }
    if (!before.length) return;
    let current = true;
    productsNow(before)
      .then((found) => current && setProducts(before.flatMap((s) => found.find((p) => p.slug === s) ?? []).filter((p) => p.sizes.some((z) => !z.discontinued)).slice(0, 4)))
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [slug]);
  return <ProductRow id="recent" title="Recently viewed" products={products} />;
}
