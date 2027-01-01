"use client";

import { useState, ViewTransition } from "react";
import Link from "next/link";
import { Eye } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { allNotes, fromPrice, money, type Product } from "@/data/products";
import { ProductImage } from "./bottle";
import { BuyBox } from "./buy-box";

export function ProductCard({ product, large = false }: { product: Product; large?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <article className="group relative flex h-full flex-col">
      <div className={`relative flex-1 overflow-hidden bg-stage ${large ? "min-h-96" : ""}`}>
        <Link href={`/product/${product.slug}`} aria-label={product.name} className="block h-full">
          <ViewTransition name={`bottle-${product.slug}`} share="morph" default="none">
            <div className={large ? "absolute inset-6" : "p-5 sm:p-8"}>
              <ProductImage
                product={product}
                className={`w-full transition-transform duration-700 ease-out group-hover:scale-[1.06] group-hover:-rotate-2 ${large ? "h-full" : "aspect-[3/4]"}`}
              />
            </div>
          </ViewTransition>
        </Link>
        <span className="eyebrow pointer-events-none absolute top-4 left-4">{product.family}</span>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger
            aria-label={`Quick view ${product.name}`}
            className="absolute right-3 bottom-3 grid size-11 cursor-pointer place-items-center rounded-full border bg-background/60 backdrop-blur-md transition-all md:translate-y-2 md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
          >
            <Eye className="size-4.5" />
          </DialogTrigger>
          <DialogContent className="max-h-[90dvh] gap-0 overflow-y-auto border bg-surface/90 p-0 backdrop-blur-2xl sm:max-w-3xl md:grid-cols-2">
            <div className="hidden bg-stage p-8 md:block">
              <ProductImage product={product} className="h-full w-full" />
            </div>
            <div className="p-7 md:p-9">
              <p className="eyebrow">{product.family}</p>
              <DialogTitle className="headline mt-2 text-4xl">{product.name}</DialogTitle>
              <DialogDescription className="mt-3">{product.description}</DialogDescription>
              <p className="mt-4 mb-6 text-sm">{allNotes(product).join(" · ")}</p>
              <BuyBox product={product} onAdd={() => setOpen(false)} />
              <Link href={`/product/${product.slug}`} onClick={() => setOpen(false)} className="mt-4 block text-center text-sm underline underline-offset-4">
                Full details
              </Link>
            </div>
          </DialogContent>
        </Dialog>
      </div>
      <Link href={`/product/${product.slug}`} className="flex items-start justify-between gap-3 pt-4">
        <span>
          <span className={`font-display block ${large ? "text-3xl" : "text-lg sm:text-xl"}`}>{product.name}</span>
          <span className="block text-sm text-muted-foreground">{product.line}</span>
        </span>
        <span className="text-sm whitespace-nowrap">{money(fromPrice(product))}</span>
      </Link>
    </article>
  );
}
