import { create } from "zustand";
import { persist } from "zustand/middleware";
import { canBuy, maxQty, sizeLabel, type Product } from "@/data/products";

export type CartLine = { slug: string; ml: number; units?: number; qty: number; name?: string };

type Cart = {
  lines: CartLine[];
  notices: string[]; // what changed in the bag, until the customer dismisses it
  open: boolean;
  known: Record<string, Product>; // the products behind the lines; not saved
  selling: boolean; // checkout is open
  ready: boolean; // the saved bag is read
  setOpen: (open: boolean) => void;
  add: (product: Product, ml: number, units: number) => void;
  setQty: (line: CartLine, qty: number) => void;
  sync: (products: Product[], quiet?: boolean) => void; // quiet: does not open the bag
  dismiss: () => void;
};

/** Said of a size that has no stock number yet. */
export const NOT_YET = "Cannot be ordered online yet";

const same = (l: CartLine, slug: string, ml: number, units = 1) => l.slug === slug && l.ml === ml && (l.units ?? 1) === units;

const sizeOf = (product: Product | undefined, line: CartLine) => product?.sizes.find((s) => s.ml === line.ml && s.units === (line.units ?? 1));

/**
 * What a line is today: its product and size, and why it cannot be bought, if so. Undefined until the product is read.
 * A size without a stock number cannot be ordered. That is only said while checkout is open.
 */
export function lineNow({ known, selling }: Pick<Cart, "known" | "selling">, line: CartLine) {
  const product = known[line.slug];
  if (!product) return;
  const size = sizeOf(product, line);
  const off = !size ? "This size is not for sale any more" : size.discontinued ? "Discontinued" : selling && size.stock === null ? NOT_YET : "";
  return { product, size, off };
}

/** How many items are in the bag, without those that are not for sale any more. */
export const countOf = (bag: Pick<Cart, "lines" | "known" | "selling">) => bag.lines.reduce((n, l) => n + (lineNow(bag, l)?.off ? 0 : l.qty), 0);

/** The lines whose product is read, with what they are today. */
export const linesNow = (bag: Pick<Cart, "lines" | "known" | "selling">) =>
  bag.lines.flatMap((line) => {
    const now = lineNow(bag, line);
    return now ? [{ ...line, ...now, stock: now.size ? maxQty(now.size) : 0 }] : [];
  });

/** Fit the bag to the current products, and say what had to change. A size that is not for sale any more stays, marked. */
function reconcile(lines: CartLine[], products: Product[]) {
  const notices: string[] = [];
  const next = lines.flatMap((line) => {
    const product = products.find((p) => p.slug === line.slug);
    const size = sizeOf(product, line);
    const label = `${product?.name ?? line.name ?? "A perfume"} (${sizeLabel(line)})`;
    if (!product) notices.push(`${label} is no longer available. We removed it from your bag.`);
    else if (!size || size.discontinued) return [{ ...line, name: product.name }];
    else if (!canBuy(size)) notices.push(`${label} is out of stock. We removed it from your bag.`);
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
      selling: false,
      ready: false,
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
      sync: (products, quiet = false) =>
        set((s) => {
          const { next, notices } = reconcile(s.lines, products);
          const known = Object.fromEntries(products.map((p) => [p.slug, p]));
          // Open the bag so the message is seen.
          if (notices.length) return { known, lines: next, notices: [...s.notices, ...notices], open: s.open || !quiet };
          return next.some((l, i) => l.name !== s.lines[i].name) ? { known, lines: next } : { known };
        }),
      dismiss: () => set({ notices: [] }),
    }),
    { name: "sporshiya-cart", partialize: (s) => ({ lines: s.lines, notices: s.notices }), skipHydration: true, onRehydrateStorage: () => () => useCart.setState({ ready: true }) },
  ),
);
