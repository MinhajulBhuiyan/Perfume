"use client";

import { useState } from "react";
import { BACKORDER, canBuy, inStock, maxQty, money, packName, shortName, sizeLabel, whyNot, type Product, type Size } from "@/data/products";
import { NOT_YET, tooLarge, useCart } from "@/lib/cart";
import { useCatalog } from "@/components/catalog";
import { usePickedPicture } from "./picked-picture";
import { Price } from "./price";

/** Says how high the bar at the bottom is, for what stands on top of it (the comparison). */
const measure = (bar: HTMLDivElement | null) => {
  if (!bar) return;
  const page = document.documentElement.style;
  const watch = new ResizeObserver(() => page.setProperty("--buy-bar", `${bar.offsetHeight}px`));
  watch.observe(bar);
  return () => {
    watch.disconnect();
    page.removeProperty("--buy-bar");
  };
};

type Props = { product: Product; onAdd?: () => void; sticky?: boolean };

export function BuyBox(props: Props) {
  // Every size is switched off.
  if (!props.product.sizes.length) return <p className="type-h3">Not for sale just now</p>;
  return <Sizes {...props} />;
}

function Sizes({ product, onAdd, sticky = false }: Props) {
  const { pick } = usePickedPicture();
  const [picked, setPicked] = useState<string>();
  const add = useCart((s) => s.add);
  // While checkout is open, a size without a stock number, or one that is too large to send, cannot be ordered.
  const { selling, limits } = useCatalog();
  const notYet = (s: Size) => (selling && (tooLarge(s, limits) || (s.stock === null ? NOT_YET : ""))) || "";
  // The middle size to start with, or the first one that is in stock, or that can be ordered.
  const order: (Size | undefined)[] = [product.sizes[1], ...product.sizes];
  const usual = order.find((s) => s && canBuy(s) && inStock(s) && !notYet(s)) ?? order.find((s) => s && canBuy(s) && inStock(s)) ?? order.find((s) => s && canBuy(s)) ?? product.sizes[0];
  const size = product.sizes.find((s) => sizeLabel(s) === picked) ?? usual;
  const { ml, units, price } = size;
  const inBag = useCart((s) => s.lines.find((l) => l.slug === product.slug && l.ml === ml && (l.units ?? 1) === units)?.qty ?? 0);
  const blocked = !canBuy(size) ? whyNot(size) : notYet(size) ? notYet(size) : inBag >= maxQty(size) ? `All ${maxQty(size)} are in your bag` : null;
  const buy = () => {
    onAdd?.();
    add(product, ml, units);
  };
  return (
    <>
      <p className="type-h3"><Price price={price} was={size.was} /></p>
      <p className="mb-5 font-medium text-primary" aria-live="polite">{units > 1 && `Price for the ${packName(product, size)}, not for one bottle.`}</p>
      <fieldset>
        <legend className="type-label mb-3 text-muted-foreground">Size</legend>
        <div className="flex flex-wrap gap-2">
          {product.sizes.map((s) => (
            <button key={sizeLabel(s)} type="button" aria-pressed={s === size} disabled={!canBuy(s)} onClick={() => { setPicked(sizeLabel(s)); if (s.image) pick(s.image); }} className="chip disabled:cursor-default disabled:opacity-50">
              {sizeLabel(s)}{!canBuy(s) && ` · ${whyNot(s)}`}
            </button>
          ))}
        </div>
      </fieldset>
      <p className="type-small mt-3 text-muted-foreground empty:hidden" aria-live="polite">{canBuy(size) && !inStock(size) && `${BACKORDER}.`}</p>
      <button type="button" onClick={buy} disabled={!!blocked} className="btn btn-solid mt-6 w-full disabled:cursor-default disabled:opacity-60">
        {blocked ?? "Add to cart"}
      </button>
      {sticky && (
        <div ref={measure} data-sticky-buy className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-4 border-t bg-background p-3 md:hidden">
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
