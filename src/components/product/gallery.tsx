"use client";

import { useState, ViewTransition } from "react";
import type { Product } from "@/data/products";
import { ProductImage } from "./bottle";

const views = [
  { label: "Front", frame: "", art: "" },
  { label: "Detail", frame: "", art: "scale-[1.9] translate-y-[-8%]" },
  { label: "Mood", frame: "mood", art: "rotate-[-14deg] scale-90" },
];

export function Gallery({ product }: { product: Product }) {
  const [view, setView] = useState(0);
  const current = views[view];
  return (
    <div className="md:sticky md:top-20 md:self-start">
      <div
        className="relative h-[62svh] overflow-hidden bg-stage md:h-[calc(100svh-15rem)] md:min-h-96"
        style={current.frame ? { background: `radial-gradient(circle at 60% 35%, ${product.liquid}, var(--stage) 72%)` } : undefined}
      >
        <ViewTransition name={`bottle-${product.slug}`} share="morph" default="none">
          <div className="absolute inset-8">
            <ProductImage product={product} className={`h-full w-full transition-transform duration-700 ${current.art}`} />
          </div>
        </ViewTransition>
        <p className="absolute top-3 right-3 rounded-full bg-background/70 px-3 py-1 text-[11px] text-muted-foreground">
          {product.image ? current.label : "Placeholder image"}
        </p>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-3">
        {views.map((v, i) => (
          <button key={v.label} type="button" onClick={() => setView(i)} aria-pressed={view === i} className="cursor-pointer border border-transparent bg-stage py-2 text-xs aria-pressed:border-foreground">
            <span className="mx-auto block h-16 w-12 overflow-hidden">
              <ProductImage product={product} className={`h-full w-full ${v.art}`} />
            </span>
            {v.label}
          </button>
        ))}
      </div>
    </div>
  );
}
