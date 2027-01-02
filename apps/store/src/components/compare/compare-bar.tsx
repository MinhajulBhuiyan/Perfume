"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { Photo } from "@/components/product/photo";
import { useCompare } from "@/lib/compare";

/** At the bottom of the shop while perfumes are chosen. Not where the customer orders, or already compares. */
export function CompareBar() {
  const { items, notice, remove, clear } = useCompare();
  const path = usePathname();
  if (!(items.length || notice) || /^\/(compare|checkout|order|account)(\/|$)/.test(path)) return null;
  return (
    <>
      <div aria-hidden className="h-20" />
      {/* On a phone it is above the bar that buys the product. */}
      <section data-compare-bar aria-label="Comparison" className="fixed inset-x-0 bottom-[var(--buy-bar,0px)] z-30 animate-in border-t bg-background py-3 duration-300 fade-in slide-in-from-bottom-4">
        <div className="shell">
          <p role="status" className="type-small mb-2 font-medium text-primary empty:hidden">{notice}</p>
          <div className="flex items-center gap-2 sm:gap-4">
            <ul className="flex gap-1.5 sm:gap-3">
              {items.map((i) => (
                <li key={i.slug}>
                  <button type="button" onClick={() => remove(i.slug)} aria-label={`Take ${i.name} out of the comparison`} title={i.name} className="relative block cursor-pointer">
                    <Photo src={i.image} alt="" sizes="48px" style={{ backgroundColor: "#fff" }} className="size-9 rounded-lg sm:size-12" imageClassName="object-contain" />
                    <X aria-hidden className="absolute -top-1 -right-1 size-4 rounded-full border bg-background p-0.5" />
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" onClick={clear} className="link type-label ml-auto cursor-pointer text-muted-foreground max-sm:tracking-wide">Clear</button>
            {items.length > 0 && <Link href="/compare" className="btn btn-solid !min-h-10 max-sm:!px-4">Compare<span className="max-sm:hidden"> ({items.length})</span></Link>}
          </div>
        </div>
      </section>
    </>
  );
}
