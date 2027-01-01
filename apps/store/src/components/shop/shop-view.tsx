"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ProductCard } from "@/components/product/product-card";
import type { Product } from "@/data/products";
import { useCatalog } from "@/components/catalog";

const sorts = {
  newest: "Newest",
  low: "Price: low to high",
  high: "Price: high to low",
};
const prices = [10, 20, 30];

export type Filters = {
  q: string;
  brand: string;
  category: string;
  max: number | null;
  sort: keyof typeof sorts;
  page: number;
};

/** The filters live in the address, and the server fetches only the page being shown. */
export function ShopView({ products: shown, total, pages, filters }: { products: Product[]; total: number; pages: number; filters: Filters }) {
  const { brands, categories } = useCatalog();
  const router = useRouter();
  const [busy, start] = useTransition();
  const { brand, category, max, sort, page } = filters;

  const go = (change: Partial<Filters>, scroll = false) => {
    const next = { ...filters, page: 1, ...change };
    const params = new URLSearchParams();
    if (next.q) params.set("q", next.q);
    if (next.brand) params.set("brand", next.brand);
    if (next.category) params.set("category", next.category);
    if (next.max) params.set("max", String(next.max));
    if (next.sort !== "newest") params.set("sort", next.sort);
    if (next.page > 1) params.set("page", String(next.page));
    const query = params.toString();
    start(() => router.replace(query ? `/shop?${query}` : "/shop", { scroll }));
  };

  // The search box keeps its own text and updates the address shortly after typing stops.
  const [text, setText] = useState(filters.q);
  const [seen, setSeen] = useState(filters.q);
  if (filters.q !== seen) {
    setSeen(filters.q);
    if (filters.q !== text.slice(0, 80)) setText(filters.q);
  }
  useEffect(() => {
    if (text === filters.q) return;
    const timer = setTimeout(() => go({ q: text }), 300);
    return () => clearTimeout(timer);
  });

  const clear = () => {
    setText("");
    go({ q: "", brand: "", category: "", max: null });
  };
  const active = (max ? 1 : 0) + (brand ? 1 : 0) + (category ? 1 : 0);
  // What is narrowing the list, each with the change that removes it.
  const chosen: [string, Partial<Filters>][] = [
    ...(filters.q ? [[`“${filters.q}”`, { q: "" }] as [string, Partial<Filters>]] : []),
    ...(brand ? [[brand, { brand: "" }] as [string, Partial<Filters>]] : []),
    ...(max ? [[`Up to £${max}`, { max: null }] as [string, Partial<Filters>]] : []),
  ];
  const last = Math.min(page, pages);
  const numbers = [...new Set([1, last - 1, last, last + 1, pages])].filter((n) => n >= 1 && n <= pages);
  const brandSelect = (className: string) => (
    <select value={brand} onChange={(e) => go({ brand: e.target.value })} aria-label="Brand" className={className}>
      <option value="">All brands</option>
      {brands.map((b) => <option key={b}>{b}</option>)}
    </select>
  );

  return (
    <div className="pt-18">
      <header className="shell py-8 md:py-12">
        <h1 className="type-h1">{brand || category || "All perfumes"}</h1>
      </header>

      <div className="sticky top-18 z-20 border-y bg-background">
        <div className="shell flex flex-wrap items-center gap-2 py-3">
          <Sheet>
            <SheetTrigger className="chip flex items-center gap-2">
              <SlidersHorizontal className="size-4" /> Filter{active > 0 && ` (${active})`}
            </SheetTrigger>
            <SheetContent side="left" className="overflow-y-auto rounded-r-2xl bg-background p-6">
              <SheetTitle className="type-h2">Filter</SheetTitle>
              <SheetDescription className="type-small">{total} perfumes match</SheetDescription>
              <fieldset>
                <legend className="eyebrow mb-3">Brand</legend>
                {brandSelect("chip w-full bg-background")}
              </fieldset>
              <fieldset className="mt-4">
                <legend className="eyebrow mb-3">Category</legend>
                <div className="flex flex-wrap gap-2">
                  {categories.map((c) => (
                    <button key={c} type="button" className="chip" aria-pressed={category === c} onClick={() => go({ category: category === c ? "" : c })}>
                      {c}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset className="mt-4">
                <legend className="eyebrow mb-3">Price</legend>
                <div className="flex flex-wrap gap-2">
                  {prices.map((p) => (
                    <button key={p} type="button" className="chip" aria-pressed={max === p} onClick={() => go({ max: max === p ? null : p })}>
                      Up to £{p}
                    </button>
                  ))}
                </div>
              </fieldset>
              <button type="button" className="btn btn-line mt-auto" onClick={clear}>Clear all</button>
            </SheetContent>
          </Sheet>
          {brandSelect("chip hidden w-44 min-w-0 bg-background text-center md:block")}
          <select value={sort} onChange={(e) => go({ sort: e.target.value as keyof typeof sorts })} aria-label="Sort by" className="chip ml-auto min-w-0 bg-background text-center max-sm:flex-1 max-sm:px-3">
            {Object.entries(sorts).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <label className="field flex w-full items-center gap-2 sm:w-60">
            <Search className="size-4 shrink-0" />
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search perfumes" aria-label="Search perfumes" className="w-full min-w-0 bg-transparent outline-none placeholder:text-muted-foreground" />
          </label>
        </div>
      </div>

      <nav aria-label="Category" className="shell flex gap-2 overflow-x-auto pt-4 pb-1">
        {["", ...categories].map((c) => (
          <button key={c} type="button" className="chip shrink-0 !min-h-10" aria-pressed={category === c} onClick={() => go({ category: c })}>
            {c || "All"}
          </button>
        ))}
      </nav>

      <div className={`shell pt-5 pb-16 transition-opacity md:pb-24 ${busy ? "opacity-60" : ""}`}>
        <div className="mb-6 flex flex-wrap items-center gap-2">
          <p className="type-small mr-2 text-muted-foreground" aria-live="polite">{total} {total === 1 ? "perfume" : "perfumes"}</p>
          {chosen.map(([label, change]) => (
            <button key={label} type="button" aria-label={`Remove ${label}`} className="type-small flex cursor-pointer items-center gap-1.5 rounded-full bg-blush px-3 py-1" onClick={() => { if ("q" in change) setText(""); go(change); }}>
              {label} <X className="size-3.5" />
            </button>
          ))}
        </div>
        {shown.length ? (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-3 xl:grid-cols-4">
            <AnimatePresence mode="popLayout" initial={false}>
              {shown.map((p) => (
                <motion.li key={p.slug} layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }}>
                  <ProductCard product={p} section="shop" />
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
        {pages > 1 && (
          <nav aria-label="Pages" className="mt-12 flex items-center justify-center gap-0.5 sm:gap-2">
            <button type="button" aria-label="Previous page" className="icon-btn !size-9 disabled:cursor-default disabled:opacity-30" disabled={page <= 1} onClick={() => go({ page: last - 1 }, true)}><ChevronLeft className="size-4" /></button>
            {numbers.map((n, i) => (
              <span key={n} className="flex items-center gap-0.5 sm:gap-2">
                {i > 0 && n - numbers[i - 1] > 1 && <span aria-hidden className="w-6 text-center">…</span>}
                <button type="button" aria-label={`Page ${n}`} aria-current={n === last ? "page" : undefined} className="icon-btn type-small !size-9 aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground" onClick={() => go({ page: n }, true)}>{n}</button>
              </span>
            ))}
            <button type="button" aria-label="Next page" className="icon-btn !size-9 disabled:cursor-default disabled:opacity-30" disabled={page >= pages} onClick={() => go({ page: last + 1 }, true)}><ChevronRight className="size-4" /></button>
          </nav>
        )}
      </div>
    </div>
  );
}
