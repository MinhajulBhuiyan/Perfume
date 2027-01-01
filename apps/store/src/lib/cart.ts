import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Product } from "@/data/products";

export type CartLine = { slug: string; ml: number; qty: number; name?: string };

type Cart = {
  lines: CartLine[];
  notices: string[]; // what changed in the bag, until the customer dismisses it
  open: boolean;
  setOpen: (open: boolean) => void;
  add: (product: Product, ml: number) => void;
  setQty: (slug: string, ml: number, qty: number) => void;
  sync: (products: Product[]) => void;
  dismiss: () => void;
};

const same = (l: CartLine, slug: string, ml: number) => l.slug === slug && l.ml === ml;

/** Fit the bag to the current products, and say what had to change. */
function reconcile(lines: CartLine[], products: Product[]) {
  const notices: string[] = [];
  const next = lines.flatMap((line) => {
    const product = products.find((p) => p.slug === line.slug);
    const size = product?.sizes.find((s) => s.ml === line.ml);
    const label = `${product?.name ?? line.name ?? "A perfume"} (${line.ml} ml)`;
    if (!product || !size) notices.push(`${label} is no longer available. We removed it from your bag.`);
    else if (size.stock < 1) notices.push(`${label} is out of stock. We removed it from your bag.`);
    else if (line.qty > size.stock) {
      notices.push(`Only ${size.stock} of ${label} left. We reduced the quantity from ${line.qty}.`);
      return [{ ...line, name: product.name, qty: size.stock }];
    } else return [{ ...line, name: product.name }];
    return [];
  });
  return { next, notices };
}

export const useCart = create<Cart>()(
  persist(
    (set) => ({
      lines: [],
      notices: [],
      open: false,
      setOpen: (open) => set({ open }),
      add: (product, ml) =>
        set((s) => {
          const stock = product.sizes.find((z) => z.ml === ml)?.stock ?? 0;
          const line = s.lines.find((l) => same(l, product.slug, ml));
          if ((line?.qty ?? 0) >= stock) return { open: true };
          return {
            open: true,
            lines: line
              ? s.lines.map((l) => (l === line ? { ...l, qty: l.qty + 1 } : l))
              : [...s.lines, { slug: product.slug, name: product.name, ml, qty: 1 }],
          };
        }),
      setQty: (slug, ml, qty) =>
        set((s) => ({
          lines:
            qty < 1
              ? s.lines.filter((l) => !same(l, slug, ml))
              : s.lines.map((l) => (same(l, slug, ml) ? { ...l, qty } : l)),
        })),
      sync: (products) =>
        set((s) => {
          const { next, notices } = reconcile(s.lines, products);
          // Open the bag so the message is seen.
          if (notices.length) return { lines: next, notices: [...s.notices, ...notices], open: true };
          return next.some((l, i) => l.name !== s.lines[i].name) ? { lines: next } : s;
        }),
      dismiss: () => set({ notices: [] }),
    }),
    { name: "sporshiya-cart", partialize: (s) => ({ lines: s.lines, notices: s.notices }), skipHydration: true },
  ),
);
