import { create } from "zustand";
import { persist } from "zustand/middleware";
import { MOST, type Product } from "@/data/products";

const KEY = "sporshiya-compare";

/** What is kept of a perfume: enough to show it in the bar. Its price and details are always read again. size: as its label says. */
export type Picked = { slug: string; name: string; image: string; size?: string };

type Compare = {
  items: Picked[];
  notice: string; // what the customer should know, until the next change
  ready: boolean; // the saved ones are read
  toggle: (product: Product) => void;
  remove: (slug: string) => void;
  pickSize: (slug: string, size: string) => void;
  clear: () => void;
  sync: (products: Product[], asked: string[]) => void; // takes out what the shop does not have any more
};

const isPicked = (v: unknown): v is Picked => {
  const p = v as Picked | null;
  return typeof p?.slug === "string" && typeof p.name === "string" && typeof p.image === "string" && p.image.startsWith("https://");
};

/** The perfumes to compare. They stay in the customer's own browser. */
export const useCompare = create<Compare>()(
  persist(
    (set) => ({
      items: [],
      notice: "",
      ready: false,
      toggle: ({ slug, name, image }) =>
        set(({ items }) => {
          if (items.some((i) => i.slug === slug)) return { items: items.filter((i) => i.slug !== slug), notice: "" };
          if (items.length >= MOST) return { notice: `You can compare ${MOST} perfumes. Take one out first.` };
          return { items: [...items, { slug, name, image }], notice: "" };
        }),
      remove: (slug) => set(({ items }) => ({ items: items.filter((i) => i.slug !== slug), notice: "" })),
      pickSize: (slug, size) => set(({ items }) => ({ items: items.map((i) => (i.slug === slug ? { ...i, size } : i)) })),
      clear: () => set({ items: [], notice: "" }),
      sync: (products, asked) =>
        set(({ items }) => {
          const gone = items.filter((i) => asked.includes(i.slug) && !products.some((p) => p.slug === i.slug));
          if (!gone.length) return {};
          const names = gone.map((i) => i.name).join(", ");
          return { items: items.filter((i) => !gone.includes(i)), notice: `${names} ${gone.length === 1 ? "is" : "are"} not in the shop any more. We took ${gone.length === 1 ? "it" : "them"} out of your comparison.` };
        }),
    }),
    {
      name: KEY,
      partialize: ({ items }) => ({ items }),
      skipHydration: true,
      // What is in the browser can be old or changed by hand.
      merge: (kept, now) => {
        const items = (kept as { items?: unknown } | undefined)?.items;
        return { ...now, items: Array.isArray(items) ? items.filter(isPicked).filter((i, n, all) => all.findIndex((x) => x.slug === i.slug) === n).slice(0, MOST) : [] };
      },
      onRehydrateStorage: () => () => useCompare.setState({ ready: true }),
    },
  ),
);

/** Reads the saved ones, and again when another tab of the shop changes them. Gives back how to stop. */
export function keepCompare() {
  useCompare.persist?.rehydrate();
  const other = (e: StorageEvent) => e.key === KEY && useCompare.persist?.rehydrate();
  window.addEventListener("storage", other);
  return () => window.removeEventListener("storage", other);
}
