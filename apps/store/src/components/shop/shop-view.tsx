"use client";

import { useEffect, useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import type { Choice, Facets } from "@perfume/shared/server";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Photo } from "@/components/product/photo";
import { ProductCard } from "@/components/product/product-card";
import type { Product } from "@/data/products";
import { Pages } from "./pages";

const sorts = {
  newest: "Newest",
  low: "Price: low to high",
  high: "Price: high to low",
};
const TOP_NOTES = 12; // the rest are found with the search box

export type Filters = {
  q: string;
  brand: string;
  category: string;
  families: string[];
  types: string[];
  notes: string[];
  collections: string[];
  ml: number[];
  max: number | null;
  inStock: boolean;
  sort: keyof typeof sorts;
  page: number;
};
const none: Partial<Filters> = { q: "", brand: "", category: "", families: [], types: [], notes: [], collections: [], ml: [], max: null, inStock: false };

const href = (f: Filters) => {
  const params = new URLSearchParams();
  const set = (key: string, ...values: (string | number)[]) => values.forEach((v) => v && params.append(key, String(v)));
  set("q", f.q);
  set("brand", f.brand);
  set("category", f.category);
  set("family", ...f.families);
  set("type", ...f.types);
  set("note", ...f.notes);
  set("collection", ...f.collections);
  set("ml", ...f.ml);
  set("max", f.max ?? "");
  set("stock", f.inStock ? 1 : "");
  set("sort", f.sort === "newest" ? "" : f.sort);
  set("page", f.page > 1 ? f.page : "");
  const query = params.toString();
  return query ? `/shop?${query}` : "/shop";
};

/** The choices of one filter. What is chosen stays, also when nothing matches it any more, so that it can be taken off. */
const withChosen = (choices: Choice[], chosen: (string | number)[]): Choice[] => [
  ...choices,
  ...chosen.map(String).filter((name) => name && !choices.some((c) => c.name === name)).map((name) => ({ name, count: 0 })),
];

const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((i) => i !== item) : [...list, item]);

type GroupProps = { title: string; choices: Choice[]; on: (name: string) => boolean; pick: (name: string) => void; label?: (name: string) => string; children?: React.ReactNode };

/** One filter in the panel. Not there when it has no choices. */
function Group({ title, choices, on, pick, label = (name) => name, children }: GroupProps) {
  if (!choices.length && !children) return null;
  return (
    <fieldset className="mt-4 min-w-0">
      <legend className="eyebrow mb-3">{title}</legend>
      {children}
      <div className="flex flex-wrap gap-2">
        {choices.map(({ name, count }) => (
          <button key={name} type="button" className="chip !min-h-10 !px-4 text-left" aria-pressed={on(name)} onClick={() => pick(name)}>
            {label(name)} <span className="ml-1 font-normal tracking-normal text-muted-foreground">{count}</span>
          </button>
        ))}
      </div>
    </fieldset>
  );
}

type Props = { products: Product[]; total: number; facets: Facets; pages: number; filters: Filters };

/** The filters live in the address, and the server fetches only the page being shown. */
export function ShopView({ products: shown, total, facets, pages, filters: current }: Props) {
  const router = useRouter();
  const [busy, start] = useTransition();
  // What was just clicked counts at once, so that the next click adds to it before the server has answered.
  const [filters, setFilters] = useOptimistic(current);
  const { brand, category, max, sort, page } = filters;

  const go = (change: Partial<Filters>, scroll = false) => {
    const next = { ...filters, page: 1, ...change };
    start(() => {
      setFilters(next);
      router.replace(href(next), { scroll });
    });
  };

  // The search box keeps its own text and updates the address shortly after typing stops.
  const [text, setText] = useState(filters.q);
  const [seen, setSeen] = useState(filters.q);
  if (filters.q !== seen) {
    setSeen(filters.q);
    if (filters.q !== text) setText(filters.q);
  }
  useEffect(() => {
    if (text === filters.q) return;
    const timer = setTimeout(() => go({ q: text }), 300);
    return () => clearTimeout(timer);
  });

  const [noteText, setNoteText] = useState("");
  const clear = () => {
    setText("");
    setNoteText("");
    go(none);
  };

  // What is narrowing the list, each with the change that removes it.
  const chosen: [string, Partial<Filters>][] = [];
  if (filters.q) chosen.push([`“${filters.q}”`, { q: "" }]);
  if (brand) chosen.push([brand, { brand: "" }]);
  for (const key of ["collections", "families", "types", "notes"] as const) {
    for (const name of filters[key]) chosen.push([name, { [key]: toggle(filters[key], name) }]);
  }
  for (const ml of filters.ml) chosen.push([`${ml} ml`, { ml: toggle(filters.ml, ml) }]);
  if (max) chosen.push([`Up to £${max}`, { max: null }]);
  if (filters.inStock) chosen.push(["In stock", { inStock: false }]);
  const active = chosen.length + (category ? 1 : 0) - (filters.q ? 1 : 0);

  const brands = withChosen(facets.brands, [brand]);
  const categories = withChosen(facets.categories, [category]);
  const wanted = noteText.trim().toLowerCase();
  const notes = withChosen(facets.notes, filters.notes);
  const shownNotes = wanted ? notes.filter((n) => n.name.toLowerCase().includes(wanted)).slice(0, TOP_NOTES * 2) : notes.filter((n, i) => i < TOP_NOTES || filters.notes.includes(n.name));
  const collection = filters.collections.length === 1 ? facets.collections.find((c) => c.name === filters.collections[0]) : undefined;

  const several = (key: "families" | "types" | "notes" | "collections") => ({
    on: (name: string) => filters[key].includes(name),
    pick: (name: string) => go({ [key]: toggle(filters[key], name) }),
  });
  const brandSelect = (className: string) => (
    <select value={brand} onChange={(e) => go({ brand: e.target.value })} aria-label="Brand" className={className}>
      <option value="">All brands</option>
      {brands.map((b) => <option key={b.name} value={b.name}>{b.name} ({b.count})</option>)}
    </select>
  );

  return (
    <div className="pt-18">
      <header className="shell flex flex-wrap items-center gap-6 py-8 md:gap-10 md:py-12">
        {collection?.image && <Photo src={collection.image} alt="" sizes="160px" className="size-28 shrink-0 rounded-2xl md:size-40" />}
        <div className="max-w-2xl">
          <h1 className="type-h1">{collection?.name || brand || category || "All perfumes"}</h1>
          {collection?.description && <p className="mt-3 whitespace-pre-line text-muted-foreground">{collection.description}</p>}
        </div>
      </header>

      <div className="sticky top-18 z-20 border-y bg-background">
        <div className="shell flex flex-wrap items-center gap-2 py-3">
          <Sheet>
            <SheetTrigger className="chip flex items-center gap-2">
              <SlidersHorizontal className="size-4" /> Filter{active > 0 && ` (${active})`}
            </SheetTrigger>
            <SheetContent side="left" className="gap-0 rounded-r-2xl bg-background">
              <div className="flex-1 overflow-y-auto p-6">
                <SheetTitle className="type-h2">Filter</SheetTitle>
                <SheetDescription className="type-small mb-4">{total} {total === 1 ? "perfume matches" : "perfumes match"}</SheetDescription>
                {brands.length > 0 && (
                  <fieldset className="min-w-0">
                    <legend className="eyebrow mb-3">Brand</legend>
                    {brandSelect("chip w-full bg-background")}
                  </fieldset>
                )}
                {(facets.stock > 0 || filters.inStock) && (
                  <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3">
                    <input type="checkbox" checked={filters.inStock} onChange={(e) => go({ inStock: e.target.checked })} className="size-5 accent-primary" />
                    In stock only <span className="type-small text-muted-foreground">{facets.stock}</span>
                  </label>
                )}
                <Group title="Category" choices={categories} on={(c) => category === c} pick={(c) => go({ category: category === c ? "" : c })} />
                <Group title="Collection" choices={withChosen(facets.collections, filters.collections)} {...several("collections")} />
                <Group title="Price" choices={withChosen(facets.max, [max ?? ""])} on={(p) => max === Number(p)} pick={(p) => go({ max: max === Number(p) ? null : Number(p) })} label={(p) => `Up to £${p}`} />
                <Group title="Size" choices={withChosen(facets.ml, filters.ml)} on={(ml) => filters.ml.includes(Number(ml))} pick={(ml) => go({ ml: toggle(filters.ml, Number(ml)) })} label={(ml) => `${ml} ml`} />
                <Group title="Product type" choices={withChosen(facets.types, filters.types)} {...several("types")} />
                <Group title="Fragrance family" choices={withChosen(facets.families, filters.families)} {...several("families")} />
                <Group title="Notes" choices={shownNotes} {...several("notes")}>
                  {notes.length > TOP_NOTES && (
                    <>
                      <label className="field mb-3 flex items-center gap-2">
                        <Search className="size-4 shrink-0" />
                        <input value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Find a note" aria-label="Find a note" className="w-full min-w-0 bg-transparent outline-none placeholder:text-muted-foreground" />
                      </label>
                      {!shownNotes.length && <p className="type-small text-muted-foreground" role="status">No such note here.</p>}
                    </>
                  )}
                </Group>
              </div>
              <div className="flex gap-2 border-t p-4">
                <button type="button" className="btn btn-line flex-1 !px-3" onClick={clear}>Clear all</button>
                <SheetClose className="btn btn-solid flex-1 !px-3">Show {total}</SheetClose>
              </div>
            </SheetContent>
          </Sheet>
          {brandSelect("chip hidden w-44 min-w-0 bg-background text-center md:block")}
          <select value={sort} onChange={(e) => go({ sort: e.target.value as keyof typeof sorts })} aria-label="Sort by" className="chip ml-auto min-w-0 bg-background text-center max-sm:flex-1 max-sm:px-3">
            {Object.entries(sorts).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <label className="field flex w-full items-center gap-2 sm:w-60">
            <Search className="size-4 shrink-0" />
            <input value={text} maxLength={80} onChange={(e) => setText(e.target.value)} placeholder="Name, brand or note" aria-label="Search by name, brand or note" className="w-full min-w-0 bg-transparent outline-none placeholder:text-muted-foreground" />
          </label>
        </div>
      </div>

      {categories.length > 0 && (
        <nav aria-label="Category" className="shell flex gap-2 overflow-x-auto pt-4 pb-1">
          {["", ...categories.map((c) => c.name)].map((c) => (
            <button key={c} type="button" className="chip shrink-0 !min-h-10" aria-pressed={category === c} onClick={() => go({ category: c })}>
              {c || "All"}
            </button>
          ))}
        </nav>
      )}

      <div className={`shell pt-5 pb-16 transition-opacity md:pb-24 ${busy ? "opacity-60" : ""}`}>
        <div className="mb-6 flex flex-wrap items-center gap-2">
          <p className="type-small mr-2 text-muted-foreground" aria-live="polite">{total} {total === 1 ? "perfume" : "perfumes"}</p>
          {chosen.map(([label, change]) => (
            <button key={`${Object.keys(change)[0]}-${label}`} type="button" aria-label={`Remove ${label}`} className="type-small flex cursor-pointer items-center gap-1.5 rounded-full bg-blush px-3 py-1" onClick={() => { if ("q" in change) setText(""); go(change); }}>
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
        <Pages page={page} pages={pages} href={(n) => href({ ...filters, page: n })} onGo={(n) => go({ page: n }, true)} />
      </div>
    </div>
  );
}
