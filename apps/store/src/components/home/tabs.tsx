"use client";

import { useId, useState } from "react";
import { ProductCard } from "@/components/product/product-card";
import type { Product } from "@/data/products";

type Tab = { key: string; title: string; products: Product[] };
const words = "inline-flex h-11 items-center border-b-[3px] text-sm font-semibold tracking-[0.1em] uppercase md:text-base";

/** New in, Offers and Best sellers: one of them at a time. Only the ones with products are given. */
export function HomeTabs({ tabs }: { tabs: Tab[] }) {
  const id = useId();
  const [open, setOpen] = useState(0);
  const go = (i: number) => {
    setOpen(i);
    document.getElementById(`${id}-tab-${i}`)?.focus();
  };
  const move: Record<string, number> = { ArrowRight: (open + 1) % tabs.length, ArrowLeft: (open + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 };
  return (
    <section aria-label="Perfumes" className="shell">
      {tabs.length > 1 ? (
        <div role="tablist" aria-label="Perfumes" className="mb-5 flex justify-center gap-5 md:mb-7 md:gap-12" onKeyDown={(e) => { if (e.key in move) { e.preventDefault(); go(move[e.key]); } }}>
          {tabs.map((t, i) => (
            <button key={t.key} id={`${id}-tab-${i}`} type="button" role="tab" aria-selected={i === open} aria-controls={`${id}-panel-${i}`} tabIndex={i === open ? 0 : -1} onClick={() => setOpen(i)} className={`${words} cursor-pointer whitespace-nowrap ${i === open ? "border-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
              {t.title}
            </button>
          ))}
        </div>
      ) : (
        <div className="mb-5 flex justify-center md:mb-7"><h2 className={`${words} border-primary`}>{tabs[0].title}</h2></div>
      )}
      {tabs.map((t, i) => (
        <div key={t.key} id={`${id}-panel-${i}`} {...(tabs.length > 1 && { role: "tabpanel", "aria-labelledby": `${id}-tab-${i}` })} hidden={i !== open}>
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
            {t.products.map((p) => <li key={p.slug}><ProductCard product={p} /></li>)}
          </ul>
        </div>
      ))}
    </section>
  );
}
