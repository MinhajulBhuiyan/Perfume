"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Search, SlidersHorizontal } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ProductCard } from "@/components/product/product-card";
import { families, fromPrice, searchProducts, type Family } from "@/data/products";
import { useCatalog } from "@/components/catalog";

const sorts = {
  featured: "Featured",
  newest: "Newest",
  low: "Price: low to high",
  high: "Price: high to low",
};
const prices = [40, 50, 60];

export function ShopView({ initialFamily }: { initialFamily?: Family }) {
  const { products } = useCatalog();
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Family[]>(initialFamily ? [initialFamily] : []);
  const [max, setMax] = useState<number | null>(null);
  const [sort, setSort] = useState<keyof typeof sorts>("featured");

  const toggle = (f: Family) => setPicked((p) => (p.includes(f) ? p.filter((x) => x !== f) : [...p, f]));
  const clear = () => { setPicked([]); setMax(null); setQuery(""); };

  const shown = searchProducts(products, query)
    .filter((p) => (!picked.length || picked.includes(p.family)) && (!max || fromPrice(p) <= max))
    .sort((a, b) => {
      if (sort === "newest") return b.addedOrder - a.addedOrder;
      if (sort === "low") return fromPrice(a) - fromPrice(b);
      if (sort === "high") return fromPrice(b) - fromPrice(a);
      return Number(b.bestSeller ?? false) - Number(a.bestSeller ?? false);
    });
  const active = picked.length + (max ? 1 : 0);

  return (
    <div className="pt-18">
      <header className="shell py-12 md:py-20">
        <h1 className="type-h1">{picked.length === 1 ? picked[0] : "All perfumes"}</h1>
      </header>

      <div className="sticky top-18 z-20 border-y bg-background">
        <div className="shell flex flex-wrap items-center gap-2 py-3">
          <Sheet>
            <SheetTrigger className="chip flex items-center gap-2">
              <SlidersHorizontal className="size-4" /> Filter{active > 0 && ` (${active})`}
            </SheetTrigger>
            <SheetContent side="left" className="overflow-y-auto rounded-r-2xl bg-background p-6">
              <SheetTitle className="type-h2">Filter</SheetTitle>
              <SheetDescription className="type-small">{shown.length} perfumes match</SheetDescription>
              <fieldset>
                <legend className="eyebrow mb-3">Family</legend>
                <div className="flex flex-wrap gap-2">
                  {families.map((f) => (
                    <button key={f.name} type="button" className="chip" aria-pressed={picked.includes(f.name)} onClick={() => toggle(f.name)}>
                      {f.name}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset className="mt-4">
                <legend className="eyebrow mb-3">Starting price</legend>
                <div className="flex flex-wrap gap-2">
                  {prices.map((p) => (
                    <button key={p} type="button" className="chip" aria-pressed={max === p} onClick={() => setMax(max === p ? null : p)}>
                      Up to £{p}
                    </button>
                  ))}
                </div>
              </fieldset>
              <button type="button" className="btn btn-line mt-auto" onClick={clear}>Clear all</button>
            </SheetContent>
          </Sheet>
          <div className="hidden gap-2 lg:flex">
            {families.map((f) => (
              <button key={f.name} type="button" className="chip" aria-pressed={picked.includes(f.name)} onClick={() => toggle(f.name)}>
                {f.name}
              </button>
            ))}
          </div>
          <select value={sort} onChange={(e) => setSort(e.target.value as keyof typeof sorts)} aria-label="Sort by" className="chip ml-auto min-w-0 bg-background text-center max-sm:flex-1 max-sm:px-3">
            {Object.entries(sorts).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <label className="field flex w-full items-center gap-2 sm:w-60">
            <Search className="size-4 shrink-0" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search names or notes" aria-label="Search names or notes" className="w-full min-w-0 bg-transparent outline-none placeholder:text-muted-foreground" />
          </label>
        </div>
      </div>

      <div className="shell pt-8 pb-16 md:pb-24">
        <p className="type-small mb-6 text-muted-foreground" aria-live="polite">{shown.length} perfumes</p>
        {shown.length ? (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-3 xl:grid-cols-4">
            <AnimatePresence mode="popLayout" initial={false}>
              {shown.map((p) => (
                <motion.li key={p.slug} layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }}>
                  <ProductCard product={p} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        ) : (
          <div className="py-24 text-center">
            <p className="type-h2">Nothing matches yet.</p>
            <button type="button" className="btn btn-line mt-8" onClick={clear}>Clear filters</button>
          </div>
        )}
      </div>
    </div>
  );
}
