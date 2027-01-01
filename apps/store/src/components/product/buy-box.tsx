"use client";

import { useState } from "react";
import { inStock, maxQty, money, packName, shortName, sizeLabel, type Product } from "@/data/products";
import { useCart } from "@/lib/cart";

export function BuyBox({ product, onAdd, sticky = false }: { product: Product; onAdd?: () => void; sticky?: boolean }) {
  const [picked, setPicked] = useState<string>();
  const add = useCart((s) => s.add);
  // The middle size to start with, or the first one that is in stock.
  const usual = [product.sizes[1], ...product.sizes].find((s) => s && inStock(s)) ?? product.sizes[0];
  const size = product.sizes.find((s) => sizeLabel(s) === picked) ?? usual;
  const { ml, units, price } = size;
  const inBag = useCart((s) => s.lines.find((l) => l.slug === product.slug && l.ml === ml && (l.units ?? 1) === units)?.qty ?? 0);
  const blocked = !inStock(size) ? "Out of stock" : inBag >= maxQty(size) ? `All ${maxQty(size)} are in your bag` : null;
  const buy = () => {
    onAdd?.();
    add(product, ml, units);
  };
  return (
    <>
      <p className="type-h3">{money(price)}</p>
      <p className="mb-5 font-medium text-primary" aria-live="polite">{units > 1 && `Price for the ${packName(product, size)}, not for one bottle.`}</p>
      <fieldset>
        <legend className="type-label mb-3 text-muted-foreground">Size</legend>
        <div className="flex flex-wrap gap-2">
          {product.sizes.map((s) => (
            <button key={sizeLabel(s)} type="button" aria-pressed={s === size} disabled={!inStock(s)} onClick={() => setPicked(sizeLabel(s))} className="chip disabled:cursor-default disabled:opacity-50">
              {sizeLabel(s)}{!inStock(s) && " · Out of stock"}
            </button>
          ))}
        </div>
      </fieldset>
      <button type="button" onClick={buy} disabled={!!blocked} className="btn btn-solid mt-6 w-full disabled:cursor-default disabled:opacity-60">
        {blocked ?? "Add to cart"}
      </button>
      {sticky && (
        <div data-sticky-buy className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-4 border-t bg-background p-3 md:hidden">
          <div className="min-w-0 flex-1">
            <p className="type-h3 truncate">{shortName(product)}</p>
            <p className="type-small text-muted-foreground">{sizeLabel(size)}{units > 1 && ` · ${packName(product, size)}`}</p>
          </div>
          <button type="button" onClick={buy} disabled={!!blocked} className="btn btn-solid disabled:cursor-default disabled:opacity-60">
            {blocked ?? `Add · ${money(price)}`}
          </button>
        </div>
      )}
    </>
  );
}
