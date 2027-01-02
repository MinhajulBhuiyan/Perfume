"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { MotionConfig } from "motion/react";
import { CatalogProvider } from "@/components/catalog";
import { productsNow } from "@/lib/actions";
import { useCart, type Limits } from "@/lib/cart";
import { keepCompare, useCompare } from "@/lib/compare";

type Props = { children: React.ReactNode; name: string; brands: number; categories: string[]; total: number; selling: boolean; limits?: Limits; accounts: boolean };

export function Providers({ children, ...catalog }: Props) {
  const { selling, limits } = catalog;
  const { ml, bottles } = limits ?? {};
  const open = useCart((s) => s.open);
  const quiet = usePathname() === "/checkout"; // says itself what changed in the bag
  const slugs = useCart((s) => [...new Set(s.lines.map((l) => l.slug))].sort().join(" "));

  useEffect(() => {
    useCart.persist.rehydrate();
  }, []);
  useEffect(() => {
    const stop = keepCompare();
    // Is what was chosen before still in the shop? The comparison itself asks again.
    const asked = useCompare.getState().items.map((i) => i.slug);
    if (asked.length && location.pathname !== "/compare") productsNow(asked).then((found) => useCompare.getState().sync(found, asked)).catch(() => {});
    return stop;
  }, []);
  useEffect(() => {
    useCart.setState({ selling, limits: ml && bottles ? { ml, bottles } : undefined });
  }, [selling, ml, bottles]);

  // Read today's prices and stock again when the bag changes or opens, when the customer comes back to the tab,
  // and now and then while the bag is open.
  useEffect(() => {
    let current = true;
    const read = () => {
      if (!slugs) return;
      productsNow(slugs.split(" "))
        .then((products) => current && useCart.getState().sync(products, quiet))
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
  }, [slugs, open, quiet]);

  return (
    <CatalogProvider {...catalog}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </CatalogProvider>
  );
}
