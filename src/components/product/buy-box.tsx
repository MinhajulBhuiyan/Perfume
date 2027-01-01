"use client";

import { useState } from "react";
import { money, type Product } from "@/data/products";
import { useCart } from "@/lib/cart";

export function BuyBox({ product, onAdd, sticky = false }: { product: Product; onAdd?: () => void; sticky?: boolean }) {
  const [ml, setMl] = useState(product.sizes[1].ml);
  const add = useCart((s) => s.add);
  const price = product.sizes.find((s) => s.ml === ml)!.price;
  const buy = () => {
    onAdd?.();
    add(product.slug, ml);
  };
  return (
    <>
      <fieldset>
        <legend className="mb-3 text-sm text-muted-foreground">Size</legend>
        <div className="flex flex-wrap gap-2">
          {product.sizes.map((s) => (
            <button key={s.ml} type="button" aria-pressed={s.ml === ml} onClick={() => setMl(s.ml)} className="chip">
              {s.ml} ml
            </button>
          ))}
        </div>
      </fieldset>
      <button type="button" onClick={buy} className="btn btn-solid mt-5 w-full">
        Add to cart · {money(price)}
      </button>
      {sticky && (
        <div data-sticky-buy className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-4 border-t bg-background/75 p-3 backdrop-blur-xl md:hidden">
          <div className="min-w-0 flex-1">
            <p className="font-display truncate">{product.name}</p>
            <p className="text-sm text-muted-foreground">{ml} ml</p>
          </div>
          <button type="button" onClick={buy} className="btn btn-solid">
            Add · {money(price)}
          </button>
        </div>
      )}
    </>
  );
}
