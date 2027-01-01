"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Minus, Plus } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { ProductImage } from "@/components/product/bottle";
import { getProduct, money } from "@/data/products";
import { useCart } from "@/lib/cart";

export function CartDrawer() {
  const { lines, open, setOpen, setQty } = useCart();
  const [note, setNote] = useState(false);
  const items = lines.flatMap((line) => {
    const product = getProduct(line.slug);
    const size = product?.sizes.find((s) => s.ml === line.ml);
    return product && size ? [{ ...line, product, price: size.price }] : [];
  });
  const count = items.reduce((n, i) => n + i.qty, 0);
  const total = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  const qtyButton = "grid size-9 cursor-pointer place-items-center rounded-full hover:bg-foreground/10";

  return (
    <Sheet open={open} onOpenChange={(v) => { setOpen(v); setNote(false); }}>
      <SheetContent className="gap-0 bg-background data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        <div className="border-b p-6">
          <SheetTitle className="headline text-3xl">Your bag</SheetTitle>
          <SheetDescription>{count ? `${count} ${count === 1 ? "item" : "items"}` : "Nothing here yet"}</SheetDescription>
        </div>
        <div className="flex-1 overflow-y-auto px-6">
          {!items.length && (
            <div className="py-16 text-center">
              <p className="font-display text-2xl">Your bag is empty.</p>
              <Link href="/shop" onClick={() => setOpen(false)} className="btn btn-solid mt-6">
                Browse perfumes
              </Link>
            </div>
          )}
          <ul>
            <AnimatePresence initial={false}>
              {items.map((i) => (
                <motion.li
                  key={`${i.slug}-${i.ml}`}
                  layout
                  initial={{ opacity: 0, x: 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 48 }}
                  className="flex gap-4 border-b py-5"
                >
                  <span className="w-20 shrink-0 bg-stage p-1">
                    <ProductImage product={i.product} className="aspect-[3/4] w-full" />
                  </span>
                  <div className="flex flex-1 flex-col">
                    <div className="flex justify-between gap-3">
                      <p className="font-display text-lg">{i.product.name}</p>
                      <p>{money(i.price * i.qty)}</p>
                    </div>
                    <p className="text-sm text-muted-foreground">{i.ml} ml</p>
                    <div className="mt-auto flex items-center">
                      <button type="button" className={qtyButton} aria-label={`Remove one ${i.product.name}`} onClick={() => setQty(i.slug, i.ml, i.qty - 1)}>
                        <Minus className="size-3.5" />
                      </button>
                      <span className="w-8 text-center text-sm">{i.qty}</span>
                      <button type="button" className={qtyButton} aria-label={`Add one ${i.product.name}`} onClick={() => setQty(i.slug, i.ml, i.qty + 1)}>
                        <Plus className="size-3.5" />
                      </button>
                      <button type="button" className="ml-auto cursor-pointer text-xs text-muted-foreground underline underline-offset-4" onClick={() => setQty(i.slug, i.ml, 0)}>
                        Remove
                      </button>
                    </div>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </div>
        {items.length > 0 && (
          <div className="border-t p-6">
            <div className="mb-4 flex justify-between text-lg">
              <span>Subtotal</span>
              <span>{money(total)}</span>
            </div>
            <button type="button" className="btn btn-solid w-full" onClick={() => setNote(true)}>
              Checkout
            </button>
            <p className="mt-3 text-center text-xs text-muted-foreground" role="status">
              {note ? "Checkout comes in the next stage. No payment is taken in this prototype." : "Design prototype with sample prices."}
            </p>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
