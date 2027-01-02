"use client";

import { Check, Scale } from "lucide-react";
import type { Product } from "@/data/products";
import { useCompare } from "@/lib/compare";

/** Puts a perfume in the comparison, or takes it out. */
export function CompareButton({ product, className = "" }: { product: Product; className?: string }) {
  const on = useCompare((s) => s.items.some((i) => i.slug === product.slug));
  const toggle = useCompare((s) => s.toggle);
  const Icon = on ? Check : Scale;
  return (
    <button type="button" aria-pressed={on} aria-label={`Compare ${product.name}`} onClick={() => toggle(product)} className={`type-label flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 text-muted-foreground transition-colors hover:text-foreground aria-pressed:text-primary ${className}`}>
      <Icon aria-hidden className="size-4" /> {on ? "Comparing" : "Compare"}
    </button>
  );
}
