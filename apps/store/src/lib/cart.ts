import { create } from "zustand";
import { persist } from "zustand/middleware";
import { inStock, maxQty, sizeLabel, type Product } from "@/data/products";

export type CartLine = { slug: string; ml: number; units?: number; qty: number; name?: string };

type Cart = {
  lines: CartLine[];
  notices: string[]; // what changed in the bag, until the customer dismisses it
  open: boolean;
  known: Record<string, Product>; // the products behind the lines; not saved
  setOpen: (open: boolean) => void;
  add: (product: Product, ml: number, units: number) => void;
  setQty: (line: CartLine, qty: number) => void;
  sync: (products: Product[]) => void;
  dismiss: () => void;
};

const same = (l: CartLine, slug: string, ml: number, units = 1) => l.slug === slug && l.ml === ml && (l.units ?? 1) === units;

/** Fit the bag to the current products, and say what had to change. */
function reconcile(lines: CartLine[], products: Product[]) {
  const notices: string[] = [];
  const next = lines.flatMap((line) => {
    const product = products.find((p) => p.slug === line.slug);
    const size = product?.sizes.find((s) => s.ml === line.ml && s.units === (line.units ?? 1));
    const label = `${product?.name ?? line.name ?? "A perfume"} (${sizeLabel(line)})`;
    if (!product || !size) notices.push(`${label} is no longer available. We removed it from your bag.`);
    else if (!inStock(size)) notices.push(`${label} is out of stock. We removed it from your bag.`);
    else if (line.qty > maxQty(size)) {
      notices.push(`Only ${maxQty(size)} of ${label} left. We reduced the quantity from ${line.qty}.`);
      return [{ ...line, name: product.name, qty: maxQty(size) }];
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
      known: {},
      setOpen: (open) => set({ open }),
      add: (product, ml, units) =>
        set((s) => {
          const size = product.sizes.find((z) => z.ml === ml && z.units === units);
          const stock = size ? maxQty(size) : 0;
          const line = s.lines.find((l) => same(l, product.slug, ml, units));
          const known = { ...s.known, [product.slug]: product };
          if ((line?.qty ?? 0) >= stock) return { open: true, known };
          return {
            open: true,
            known,
            lines: line
              ? s.lines.map((l) => (l === line ? { ...l, qty: l.qty + 1 } : l))
              : [...s.lines, { slug: product.slug, name: product.name, ml, units, qty: 1 }],
          };
        }),
      setQty: ({ slug, ml, units }, qty) =>
        set((s) => ({
          lines:
            qty < 1
              ? s.lines.filter((l) => !same(l, slug, ml, units))
              : s.lines.map((l) => (same(l, slug, ml, units) ? { ...l, qty } : l)),
        })),
      sync: (products) =>
        set((s) => {
          const { next, notices } = reconcile(s.lines, products);
          const known = Object.fromEntries(products.map((p) => [p.slug, p]));
          // Open the bag so the message is seen.
          if (notices.length) return { known, lines: next, notices: [...s.notices, ...notices], open: true };
          return next.some((l, i) => l.name !== s.lines[i].name) ? { known, lines: next } : { known };
        }),
      dismiss: () => set({ notices: [] }),
    }),
    { name: "sporshiya-cart", partialize: (s) => ({ lines: s.lines, notices: s.notices }), skipHydration: true },
  ),
);
