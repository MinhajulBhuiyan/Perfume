"use client";

import { useState } from "react";
import { money, type Product } from "@/data/products";
import { useCart } from "@/lib/cart";

export function BuyBox({ product, onAdd, sticky = false }: { product: Product; onAdd?: () => void; sticky?: boolean }) {
  const [picked, setMl] = useState<number>();
  const add = useCart((s) => s.add);
  // The middle size to start with, or the first one that is in stock.
  const usual = [product.sizes[1], ...product.sizes].find((s) => s && s.stock > 0) ?? product.sizes[0];
  const size = product.sizes.find((s) => s.ml === picked) ?? usual;
  const { ml, price, stock } = size;
  const inBag = useCart((s) => s.lines.find((l) => l.slug === product.slug && l.ml === ml)?.qty ?? 0);
  const blocked = stock < 1 ? "Out of stock" : inBag >= stock ? `All ${stock} are in your bag` : null;
  const buy = () => {
    onAdd?.();
    add(product, ml);
  };
  return (
    <>
      <fieldset>
        <legend className="type-label mb-3 text-muted-foreground">Size</legend>
        <div className="flex flex-wrap gap-2">
          {product.sizes.map((s) => (
            <button key={s.ml} type="button" aria-pressed={s.ml === ml} disabled={s.stock < 1} onClick={() => setMl(s.ml)} className="chip disabled:cursor-default disabled:opacity-50">
              {s.ml} ml{s.stock < 1 && " · Out of stock"}
            </button>
          ))}
        </div>
      </fieldset>
      <button type="button" onClick={buy} disabled={!!blocked} className="btn btn-solid mt-6 w-full disabled:cursor-default disabled:opacity-60">
        {blocked ?? `Add to cart · ${money(price)}`}
      </button>
      {sticky && (
        <div data-sticky-buy className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-4 border-t bg-background p-3 md:hidden">
          <div className="min-w-0 flex-1">
            <p className="type-h3">{product.name}</p>
            <p className="type-small text-muted-foreground">{ml} ml</p>
          </div>
          <button type="button" onClick={buy} disabled={!!blocked} className="btn btn-solid disabled:cursor-default disabled:opacity-60">
            {blocked ?? `Add · ${money(price)}`}
          </button>
        </div>
      )}
    </>
  );
}
