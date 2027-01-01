"use client";

import { ViewTransition } from "react";
import Link from "next/link";
import { fromPrice, money, type Product } from "@/data/products";
import { ProductPhoto } from "./photo";
import { QuickView } from "./quick-view";

export function ProductCard({ product }: { product: Product }) {
  return (
    <article className="group relative flex h-full flex-col">
      <div className="relative">
        <Link href={`/product/${product.slug}`} aria-label={product.name} className="block">
          <ViewTransition name={`photo-${product.slug}`} share="morph" default="none">
            <div>
              <ProductPhoto
                product={product}
                sizes="(min-width: 1024px) 25vw, 50vw"
                className="aspect-[4/5] w-full overflow-hidden rounded-2xl"
                imageClassName="group-hover:scale-[1.04]"
              />
            </div>
          </ViewTransition>
        </Link>
        <QuickView
          product={product}
          className="icon-btn absolute top-2 right-2 bg-background transition-all md:translate-y-2 md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
        />
      </div>
      <Link href={`/product/${product.slug}`} className="flex flex-col gap-1 pt-4 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
        <span>
          <span className="type-h3 block"><span className="link">{product.name}</span></span>
          <span className="type-small block text-muted-foreground">{product.line}</span>
        </span>
        <span className="type-small whitespace-nowrap sm:pt-1.5">{money(fromPrice(product))}</span>
      </Link>
    </article>
  );
}
