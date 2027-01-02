"use client";

import { useState, ViewTransition } from "react";
import type { Product } from "@/data/products";
import { ProductPhoto } from "./photo";
import { photoName } from "./photo-name";
import { usePickedPicture } from "./picked-picture";

/** The chosen picture with small ones under it. */
export function Gallery({ product }: { product: Product }) {
  const photos = [...new Set([product.image, ...product.photos, ...product.sizes.map((s) => s.image).filter(Boolean)])];
  const { image: picked, pick } = usePickedPicture();
  const view = Math.max(0, photos.indexOf(picked));
  const [name] = useState(() => photoName(product.slug));
  return (
    <div className="min-w-0 md:sticky md:top-22 md:self-start">
      <ViewTransition name={name} share="morph" default="none">
        <div>
          {/* The key restarts the skeleton when the view changes. */}
          <ProductPhoto key={view} product={{ ...product, image: photos[view] }} place={photos.length > 1 ? `${view + 1} of ${photos.length}` : undefined} sizes="(min-width: 768px) 55vw, 100vw" className="aspect-square w-full rounded-2xl md:max-h-[calc(100svh-14rem)] md:min-h-96" />
        </div>
      </ViewTransition>
      {photos.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto p-1">
          {photos.map((image, i) => (
            <button key={image} type="button" onClick={() => pick(image)} aria-pressed={view === i} aria-label={`Photo ${i + 1}`} className="size-18 shrink-0 cursor-pointer rounded-2xl border border-transparent p-1 transition-colors hover:border-border aria-pressed:border-foreground">
              <ProductPhoto product={{ ...product, image }} sizes="72px" className="size-full rounded-xl" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
