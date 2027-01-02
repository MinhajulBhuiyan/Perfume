"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Minus, Plus } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { ProductPhoto } from "@/components/product/photo";
import { Price } from "@/components/product/price";
import { BACKORDER, inStock, money, packName, shortName, sizeLabel } from "@/data/products";
import { linesNow, overLimit, useCart } from "@/lib/cart";

export function CartDrawer() {
  const { lines, notices, open, known, selling, limits, setOpen, setQty, dismiss } = useCart();
  const [note, setNote] = useState(false);
  const items = linesNow({ lines, known, selling, limits });
  // What is not for sale any more is shown, but not counted.
  const live = items.filter((i) => !i.off);
  const over = overLimit({ selling, limits }, live);
  const count = live.reduce((n, i) => n + i.qty, 0);
  const total = live.reduce((sum, i) => sum + i.size!.price * i.qty, 0);

  return (
    <Sheet open={open} onOpenChange={(v) => { setOpen(v); setNote(false); }}>
      <SheetContent className="gap-0 bg-background data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        <div className="border-b p-6">
          <SheetTitle className="type-h3">Your bag</SheetTitle>
          <SheetDescription className="type-small">{count ? `${count} ${count === 1 ? "item" : "items"}` : lines.length > items.length ? "Loading…" : items.length ? "Nothing to buy just now" : "Nothing here yet"}</SheetDescription>
        </div>
        <div className="flex-1 overflow-y-auto px-6">
          {notices.length > 0 && (
            <div role="alert" className="type-small mt-5 rounded-2xl bg-blush p-4">
              <ul className="space-y-2">
                {notices.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
              <button type="button" onClick={dismiss} className="link type-label mt-3 cursor-pointer">
                OK
              </button>
            </div>
          )}
          {!lines.length && (
            <div className="py-16 text-center">
              <p className="type-h3">Your bag is empty.</p>
              <Link href="/shop" onClick={() => setOpen(false)} className="btn btn-solid mt-8">
                Browse perfumes
              </Link>
            </div>
          )}
          <ul>
            <AnimatePresence initial={false}>
              {items.map((i) => (
                <motion.li
                  key={`${i.slug}-${sizeLabel(i)}`}
                  layout
                  initial={{ opacity: 0, x: 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 48 }}
                  className="flex gap-4 border-b py-5"
                >
                  <ProductPhoto product={i.product} sizes="80px" className="aspect-square w-20 shrink-0 self-start overflow-hidden rounded-xl" />
                  <div className="flex flex-1 flex-col">
                    <div className="flex justify-between gap-3">
                      <p className="type-h3 !text-xl">{shortName(i.product)}</p>
                      {i.size && !i.off && <p><Price price={i.size.price} was={i.size.was} times={i.qty} /></p>}
                    </div>
                    <p className="type-small text-muted-foreground">
                      {i.product.brand && `${i.product.brand} · `}{sizeLabel(i)}{(i.units ?? 1) > 1 && ` · ${packName(i.product, i)}`}{!i.off && i.qty >= i.stock && ` · only ${i.stock} in stock`}
                    </p>
                    {i.off && <p className="type-small mt-1 font-medium text-primary">{i.off}. It is not in the total.</p>}
                    {i.size && !i.off && !inStock(i.size) && <p className="type-small mt-1 text-muted-foreground">{BACKORDER}.</p>}
                    <div className="mt-3 flex items-center">
                      {!i.off && <>
                      <button type="button" className="icon-btn !size-9 border sm:!size-11" aria-label={`Remove one ${i.product.name}`} onClick={() => setQty(i, i.qty - 1)}>
                        <Minus className="size-3.5" />
                      </button>
                      <span className="type-small w-8 text-center">{i.qty}</span>
                      <button type="button" disabled={i.qty >= i.stock} className="icon-btn !size-9 border disabled:cursor-default disabled:opacity-40 sm:!size-11" aria-label={`Add one ${i.product.name}`} onClick={() => setQty(i, i.qty + 1)}>
                        <Plus className="size-3.5" />
                      </button>
                      </>}
                      <button type="button" className="link type-label ml-auto shrink-0 cursor-pointer max-sm:tracking-wide text-muted-foreground" onClick={() => setQty(i, 0)}>
                        Remove
                      </button>
                    </div>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </div>
        {live.length > 0 && (
          <div className="border-t p-6">
            <div className="type-body mb-4 flex justify-between">
              <span>Subtotal</span>
              <span>{money(total)}</span>
            </div>
            {over ? (
              <p role="alert" className="type-small rounded-2xl bg-blush p-4">{over}</p>
            ) : selling ? (
              <Link href="/checkout" onClick={() => setOpen(false)} className="btn btn-solid w-full">
                Checkout
              </Link>
            ) : (
              <>
                <button type="button" className="btn btn-solid w-full" onClick={() => setNote(true)}>
                  Checkout
                </button>
                <p className="type-small mt-3 text-center text-muted-foreground" role="status">
                  {note ? "Online checkout is not open yet. No payment has been taken." : "Online checkout is not open yet."}
                </p>
              </>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
