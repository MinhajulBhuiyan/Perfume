"use client";

import { useEffect } from "react";
import { MotionConfig } from "motion/react";
import { CatalogProvider } from "@/components/catalog";
import { productsNow } from "@/lib/actions";
import { useCart } from "@/lib/cart";

type Props = { children: React.ReactNode; brands: number; categories: string[]; total: number };

export function Providers({ children, ...catalog }: Props) {
  const open = useCart((s) => s.open);
  const slugs = useCart((s) => [...new Set(s.lines.map((l) => l.slug))].sort().join(" "));

  useEffect(() => {
    useCart.persist.rehydrate();
  }, []);

  // Read today's prices and stock again when the bag changes or opens, when the customer comes back to the tab,
  // and now and then while the bag is open.
  useEffect(() => {
    let current = true;
    const read = () => {
      if (!slugs) return;
      productsNow(slugs.split(" "))
        .then((products) => current && useCart.getState().sync(products))
        .catch(() => {});
    };
    read();
    const back = () => document.visibilityState === "visible" && read();
    document.addEventListener("visibilitychange", back);
    const timer = open ? setInterval(back, 20_000) : undefined;
    return () => {
      current = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", back);
    };
  }, [slugs, open]);

  return (
    <CatalogProvider {...catalog}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </CatalogProvider>
  );
}
