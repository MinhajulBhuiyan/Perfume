"use client";

import { useState } from "react";
import Link from "next/link";
import { Eye } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { allNotes, type Product } from "@/data/products";
import { ProductPhoto } from "./photo";
import { BuyBox } from "./buy-box";

/** The eye button and the dialog it opens. */
export function QuickView({ product, className }: { product: Product; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger aria-label={`Quick view ${product.name}`} className={className}>
        <Eye className="size-4.5" />
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] gap-0 overflow-y-auto border bg-background p-0 sm:max-w-[min(48rem,calc(100%-2rem))] md:grid-cols-2">
        <ProductPhoto product={product} sizes="384px" className="hidden min-h-[28rem] md:block" />
        <div className="p-6 sm:p-8 md:p-10">
          <p className="eyebrow">{product.family || product.brand}</p>
          <DialogTitle className="type-h2 mt-2">{product.name}</DialogTitle>
          <DialogDescription className={product.description ? "type-body mt-3" : "sr-only"}>{product.description || product.name}</DialogDescription>
          <p className="type-small mt-4 mb-6">{allNotes(product).join(" · ")}</p>
          <BuyBox product={product} onAdd={() => setOpen(false)} />
          <Link href={`/product/${product.slug}`} onClick={() => setOpen(false)} className="mt-4 block text-center underline underline-offset-4 type-label">
            Full details
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}
