"use client";

import { Check, Scale } from "lucide-react";
import type { Product } from "@/data/products";
import { useCompare } from "@/lib/compare";

/** Puts a perfume in the comparison, or takes it out. small: only the sign, in the corner of a card. */
export function CompareButton({ product, small, className = "" }: { product: Product; small?: boolean; className?: string }) {
  const on = useCompare((s) => s.items.some((i) => i.slug === product.slug));
  const toggle = useCompare((s) => s.toggle);
  const Icon = on ? Check : Scale;
  const look = small
    ? "absolute top-1 right-1 grid size-9 place-items-center text-muted-foreground hover:text-foreground aria-pressed:bg-foreground aria-pressed:text-background"
    : "type-label flex min-h-10 w-full items-center justify-center gap-2 text-muted-foreground hover:text-foreground aria-pressed:text-foreground";
  return (
    <button type="button" aria-pressed={on} aria-label={`Compare ${product.name}`} title={small ? "Compare" : undefined} onClick={() => toggle(product)} className={`cursor-pointer ${look} ${className}`}>
      <Icon aria-hidden className="size-4" />{!small && <> {on ? "Comparing" : "Compare"}</>}
    </button>
  );
}
