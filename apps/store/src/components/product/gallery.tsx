"use client";

import type { Product } from "@/data/products";
import { ProductPhoto } from "./photo";
import { usePickedPicture } from "./picked-picture";

/** The chosen picture with small ones under it. */
export function Gallery({ product }: { product: Product }) {
  const photos = [...new Set([product.image, ...product.photos, ...product.sizes.map((s) => s.image).filter(Boolean)])];
  const { image: picked, pick } = usePickedPicture();
  const view = Math.max(0, photos.indexOf(picked));
  return (
    <div className="min-w-0 md:sticky md:top-[calc(var(--head)+1.5rem)] md:self-start">
      <ProductPhoto key={view} product={{ ...product, image: photos[view] }} place={photos.length > 1 ? `${view + 1} of ${photos.length}` : undefined} sizes="(min-width: 768px) 55vw, 100vw" className="aspect-square w-full md:max-h-[calc(100svh-14rem)] md:min-h-96" />
      {photos.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto p-1">
          {photos.map((image, i) => (
            <button key={image} type="button" onClick={() => pick(image)} aria-pressed={view === i} aria-label={`Photo ${i + 1}`} className="size-18 shrink-0 cursor-pointer border border-transparent p-1 hover:border-border aria-pressed:border-foreground">
              <ProductPhoto product={{ ...product, image }} sizes="72px" className="size-full" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
