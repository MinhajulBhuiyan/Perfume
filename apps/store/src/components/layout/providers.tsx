"use client";

import { useEffect } from "react";
import { MotionConfig } from "motion/react";
import { CatalogProvider } from "@/components/catalog";
import { bagProducts } from "@/lib/actions";
import { useCart } from "@/lib/cart";

type Props = { children: React.ReactNode; brands: string[]; categories: string[]; total: number };

export function Providers({ children, ...catalog }: Props) {
  const open = useCart((s) => s.open);
  const slugs = useCart((s) => [...new Set(s.lines.map((l) => l.slug))].sort().join(" "));

  useEffect(() => {
    useCart.persist.rehydrate();
  }, []);

  // Read the bag's products again when the bag changes or opens, and when the customer comes back to the tab.
  useEffect(() => {
    let current = true;
    const read = () => {
      if (!slugs) return;
      bagProducts(slugs.split(" "))
        .then((products) => current && useCart.getState().sync(products))
        .catch(() => {});
    };
    read();
    const back = () => document.visibilityState === "visible" && read();
    document.addEventListener("visibilitychange", back);
    return () => {
      current = false;
      document.removeEventListener("visibilitychange", back);
    };
  }, [slugs, open]);

  return (
    <CatalogProvider {...catalog}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </CatalogProvider>
  );
}
