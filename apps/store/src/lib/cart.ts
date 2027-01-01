import { create } from "zustand";
import { persist } from "zustand/middleware";

export type CartLine = { slug: string; ml: number; qty: number };

type Cart = {
  lines: CartLine[];
  open: boolean;
  setOpen: (open: boolean) => void;
  add: (slug: string, ml: number) => void;
  setQty: (slug: string, ml: number, qty: number) => void;
};

const same = (l: CartLine, slug: string, ml: number) => l.slug === slug && l.ml === ml;

export const useCart = create<Cart>()(
  persist(
    (set) => ({
      lines: [],
      open: false,
      setOpen: (open) => set({ open }),
      add: (slug, ml) =>
        set((s) => ({
          open: true,
          lines: s.lines.some((l) => same(l, slug, ml))
            ? s.lines.map((l) => (same(l, slug, ml) ? { ...l, qty: l.qty + 1 } : l))
            : [...s.lines, { slug, ml, qty: 1 }],
        })),
      setQty: (slug, ml, qty) =>
        set((s) => ({
          lines:
            qty < 1
              ? s.lines.filter((l) => !same(l, slug, ml))
              : s.lines.map((l) => (same(l, slug, ml) ? { ...l, qty } : l)),
        })),
    }),
    { name: "maison-cart", partialize: (s) => ({ lines: s.lines }), skipHydration: true },
  ),
);
