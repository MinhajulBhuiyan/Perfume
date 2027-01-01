"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { MotionConfig } from "motion/react";
import { CatalogProvider } from "@/components/catalog";
import type { Product } from "@/data/products";
import { useCart } from "@/lib/cart";

export function Providers({ children, products, live }: { children: React.ReactNode; products: Product[]; live: boolean }) {
  const router = useRouter();
  const open = useCart((s) => s.open);

  useEffect(() => {
    useCart.persist.rehydrate();
  }, []);

  // Fit the bag to what was just read. The built-in stand-in data never changes a bag.
  useEffect(() => {
    if (live) useCart.getState().sync(products);
  }, [products, live]);

  // Read the products again when the bag is opened, or the customer comes back to the tab.
  useEffect(() => {
    if (open) router.refresh();
  }, [open, router]);
  useEffect(() => {
    const back = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [router]);

  return (
    <CatalogProvider products={products} live={live}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </CatalogProvider>
  );
}
