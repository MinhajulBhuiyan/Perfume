"use client";

import { useState } from "react";
import { BACKORDER, canBuy, inStock, maxQty, money, packName, shortName, sizeLabel, whyNot, type Product, type Size } from "@/data/products";
import { NOT_YET, tooLarge, useCart } from "@/lib/cart";
import { useCatalog } from "@/components/catalog";
import { Quantity } from "@/components/quantity";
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

type Props = { product: Product };

/** The price, the sizes, how many, and the button. On a phone also a bar at the bottom of the window. */
export function BuyBox(props: Props) {
  // Every size is switched off.
  if (!props.product.sizes.length) return <p className="type-h3">Not for sale just now</p>;
  return <Sizes {...props} />;
}

function Sizes({ product }: Props) {
  const { pick } = usePickedPicture();
  const [picked, setPicked] = useState<string>();
  const [wanted, setWanted] = useState(1);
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
  // What is in the bag already counts: together never more than there are.
  const most = Math.max(1, maxQty(size) - inBag);
  const qty = Math.min(wanted, most);
  const buy = () => {
    add(product, ml, units, qty);
    setWanted(1);
  };
  return (
    <>
      <div aria-live="polite" className="mb-5">
        <p className="text-2xl leading-tight font-semibold"><Price price={price} was={size.was} /></p>
        {size.was !== null && <p className="mt-1 font-medium text-sale">Save {money(size.was - price)}</p>}
        {units > 1 && <p className="mt-1 font-medium">Price for the {packName(product, size)}, not for one bottle.</p>}
      </div>
      <fieldset>
        <legend className="type-label mb-2 !font-semibold">Size</legend>
        <div className="flex flex-wrap gap-2">
          {product.sizes.map((s) => (
            <button key={sizeLabel(s)} type="button" aria-pressed={s === size} disabled={!canBuy(s)} onClick={() => { setPicked(sizeLabel(s)); setWanted(1); if (s.image) pick(s.image); }} className="chip disabled:cursor-default disabled:opacity-50">
              {sizeLabel(s)}{!canBuy(s) && ` · ${whyNot(s)}`}
            </button>
          ))}
        </div>
      </fieldset>
      <p className="type-small mt-3 text-muted-foreground empty:hidden" aria-live="polite">{canBuy(size) && !inStock(size) && `${BACKORDER}.`}</p>
      <div className="mt-5 flex gap-3">
        {!blocked && <Quantity qty={qty} most={most} name={product.name} onChange={setWanted} />}
        <button type="button" onClick={buy} disabled={!!blocked} className="btn btn-solid flex-1 disabled:cursor-default disabled:opacity-60">
          {blocked ?? "Add to bag"}
        </button>
      </div>
      <div ref={measure} data-sticky-buy className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-4 border-t bg-background p-3 md:hidden">
        <div className="min-w-0 flex-1">
          <p className="type-name truncate">{shortName(product)}</p>
          <p className="type-small text-muted-foreground">{sizeLabel(size)} · {money(price)}</p>
        </div>
        <button type="button" onClick={buy} disabled={!!blocked} className="btn btn-solid disabled:cursor-default disabled:opacity-60">
          {blocked ?? "Add to bag"}
        </button>
      </div>
    </>
  );
}
