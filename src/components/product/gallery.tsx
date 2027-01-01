"use client";

import { useState, ViewTransition } from "react";
import { familyImage, type Product } from "@/data/products";
import { Photo, ProductPhoto } from "./photo";

const views = ["Bottle", "Detail", "Scent mood"] as const;

export function Gallery({ product }: { product: Product }) {
  const [view, setView] = useState<(typeof views)[number]>("Bottle");
  const picture = (v: (typeof views)[number], sizes: string, className: string, label: boolean) =>
    v === "Scent mood" ? (
      <Photo src={familyImage(product.family)} alt={`${product.family} mood photograph`} sizes={sizes} className={className} />
    ) : (
      <ProductPhoto product={product} label={label} sizes={sizes} className={`overflow-hidden ${className}`} imageClassName={v === "Detail" ? "scale-[1.8]" : ""} />
    );
  return (
    <div className="md:sticky md:top-22 md:self-start">
      <ViewTransition name={`photo-${product.slug}`} share="morph" default="none">
        <div>
          {/* The key restarts the skeleton when the view changes. */}
          <div key={view}>{picture(view, "(min-width: 768px) 55vw, 100vw", "h-[62svh] w-full md:h-[calc(100svh-15rem)] md:min-h-96", true)}</div>
        </div>
      </ViewTransition>
      <div className="mt-3 grid grid-cols-3 gap-3">
        {views.map((v) => (
          <button key={v} type="button" onClick={() => setView(v)} aria-pressed={view === v} className="cursor-pointer border border-transparent p-1 text-sm aria-pressed:border-foreground">
            {picture(v, "200px", "mb-1 h-16 w-full", false)}
            {v}
          </button>
        ))}
      </div>
    </div>
  );
}
