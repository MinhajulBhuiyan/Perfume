"use client";

import { ViewTransition } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { BACKORDER, canBuy, inStock, mainSize, packName, shortName, sizeLabel, whyNot, type Product } from "@/data/products";
import { useCart } from "@/lib/cart";
import { CompareButton } from "@/components/compare/compare-button";
import { ProductPhoto } from "./photo";
import { Price } from "./price";
import { photoName, rememberCard } from "./photo-name";

/** section: a name for the list this card is in, unique on the page. */
export function ProductCard({ product, section }: { product: Product; section: string }) {
  const add = useCart((s) => s.add);
  const size = mainSize(product);
  const one = product.sizes.length === 1;
  const href = `/product/${product.slug}`;
  const labels = [product.newArrival && "New", product.popular && "Popular"].filter(Boolean) as string[];
  const button = "btn btn-line mt-3 !min-h-10 w-full !px-2 !tracking-wider";
  return (
    <article className="group flex h-full flex-col">
      <Link href={href} onClick={() => rememberCard({ section, slug: product.slug, image: product.image })} aria-label={product.name} className="relative block">
        <ViewTransition name={photoName(product.slug, section)} share="morph" default="none">
          <div>
            <ProductPhoto product={product} sizes="(min-width: 1024px) 25vw, 50vw" className="aspect-square w-full overflow-hidden rounded-2xl" imageClassName="group-hover:scale-[1.04]" />
          </div>
        </ViewTransition>
        {labels.length > 0 && (
          <span className="absolute top-3 left-3 flex gap-1">
            {labels.map((l) => <span key={l} className="type-label rounded-full bg-blush px-3 py-1">{l}</span>)}
          </span>
        )}
      </Link>
      <Link href={href} onClick={() => rememberCard({ section, slug: product.slug, image: product.image })} className="flex flex-1 flex-col pt-3">
        <span className="type-small text-muted-foreground">{product.brand}</span>
        <span className="type-h3 line-clamp-2 !text-xl"><span className="link">{shortName(product)}</span></span>
        <span className="type-small mt-auto pt-1">
          {size && <>{!one && "From "}<Price price={size.price} was={size.was} /></>}
          {one && size && <span className="text-muted-foreground"> · {sizeLabel(size)}</span>}
          {one && size && size.units > 1 && <span className="block font-medium text-primary">Price for the {packName(product, size)}</span>}
          {one && size && canBuy(size) && !inStock(size) && <span className="block text-muted-foreground">{BACKORDER}</span>}
        </span>
      </Link>
      {!one || !size ? (
        <Link href={href} onClick={() => rememberCard({ section, slug: product.slug, image: product.image })} className={button}>Choose size</Link>
      ) : (
        <button type="button" disabled={!canBuy(size)} onClick={() => add(product, size.ml, size.units)} aria-label={`Add ${product.name} to cart`} className={`${button} disabled:cursor-default disabled:opacity-50`}>
          {canBuy(size) ? <><Plus className="size-4" /> Add</> : whyNot(size)}
        </button>
      )}
      <CompareButton product={product} className="mt-1" />
    </article>
  );
}
