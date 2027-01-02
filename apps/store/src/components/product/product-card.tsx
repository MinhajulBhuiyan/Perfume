"use client";

import Link from "next/link";
import { useCatalog } from "@/components/catalog";
import { CompareButton } from "@/components/compare/compare-button";
import { BACKORDER, canBuy, inStock, mainSize, money, packName, shortName, sizeLabel, whyNot, type Product } from "@/data/products";
import { TOO_LARGE, tooLarge, useCart } from "@/lib/cart";
import { ProductPhoto } from "./photo";
import { Price } from "./price";

/** A product in a list. Every line has its own place, so that all cards of a list are equally high. */
export function ProductCard({ product }: { product: Product }) {
  const add = useCart((s) => s.add);
  const { limits } = useCatalog();
  const size = mainSize(product);
  const one = product.sizes.length === 1;
  const href = `/product/${product.slug}`;
  const left = product.sizes.filter((s) => !s.discontinued);
  const blocked = left.length > 0 && left.every((s) => tooLarge(s, limits)) ? TOO_LARGE : one && size ? whyNot(size) : "";
  const labels = [product.newArrival && "New", product.popular && "Popular"].filter(Boolean) as string[];
  const notes = size
    ? [size.was !== null && <span key="save" className="text-sale">{one ? "" : "Up to "}Save {money(size.was - size.price)}</span>, size.units > 1 && one && <span key="pack">for the {packName(product, size)}</span>, !blocked && one && canBuy(size) && !inStock(size) && <span key="back" className="text-muted-foreground">{BACKORDER}</span>].filter(Boolean)
    : [];
  return (
    <article className="group relative flex h-full flex-col border bg-background p-3 text-center md:p-5">
      <Link href={href} className="flex flex-1 flex-col">
        <ProductPhoto product={product} sizes="(min-width: 1024px) 22vw, 45vw" className="aspect-[6/5] w-full" />
        <span className="mt-3 block truncate text-xs tracking-[0.12em] text-muted-foreground uppercase">{product.brand || " "}</span>
        <span className="link mt-1 line-clamp-2 min-h-[2.7em] text-[0.9375rem] leading-[1.35] font-semibold md:text-base">{shortName(product)}</span>
        <span className="mt-1 block text-[0.8125rem] text-muted-foreground">{one && size ? sizeLabel(size) : `${product.sizes.length} sizes`}</span>
        <span className="mt-1 block text-base font-semibold md:text-lg">{size && <>{!one && "From "}<Price price={size.price} was={size.was} /></>}</span>
        <span className="mt-0.5 mb-2 block min-h-5 text-xs leading-5 md:text-[0.8125rem] font-medium">{notes.map((n, i) => <span key={i}>{i > 0 && " · "}{n}</span>)}</span>
      </Link>
      {blocked ? (
        <button type="button" disabled className="btn btn-solid w-full !px-2 disabled:cursor-default disabled:opacity-50">{blocked}</button>
      ) : one && size ? (
        <button type="button" onClick={() => add(product, size.ml, size.units)} aria-label={`Add to bag: ${product.name}`} className="btn btn-solid w-full !px-2">Add to bag</button>
      ) : (
        <Link href={href} className="btn btn-solid w-full !px-2">Choose size</Link>
      )}
      {labels.length > 0 && <span className="absolute top-0 left-0 flex">{labels.map((l) => <span key={l} className="bg-foreground px-2 py-1 text-xs font-medium text-background">{l}</span>)}</span>}
      <CompareButton product={product} small />
    </article>
  );
}
