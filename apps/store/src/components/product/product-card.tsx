"use client";

import { ViewTransition } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { fromPrice, inStock, money, packName, shortName, sizeLabel, type Product } from "@/data/products";
import { useCart } from "@/lib/cart";
import { ProductPhoto } from "./photo";
import { photoName, rememberCard } from "./photo-name";

/** section: a name for the list this card is in, unique on the page. */
export function ProductCard({ product, section }: { product: Product; section: string }) {
  const add = useCart((s) => s.add);
  const [size] = product.sizes;
  const one = product.sizes.length === 1;
  const href = `/product/${product.slug}`;
  const button = "btn btn-line mt-3 !min-h-10 w-full !px-2 !tracking-wider";
  return (
    <article className="group flex h-full flex-col">
      <Link href={href} onClick={() => rememberCard({ section, slug: product.slug, image: product.image })} aria-label={product.name} className="block">
        <ViewTransition name={photoName(product.slug, section)} share="morph" default="none">
          <div>
            <ProductPhoto product={product} sizes="(min-width: 1024px) 25vw, 50vw" className="aspect-square w-full overflow-hidden rounded-2xl" imageClassName="group-hover:scale-[1.04]" />
          </div>
        </ViewTransition>
      </Link>
      <Link href={href} onClick={() => rememberCard({ section, slug: product.slug, image: product.image })} className="flex flex-1 flex-col pt-3">
        <span className="type-small text-muted-foreground">{product.brand}</span>
        <span className="type-h3 line-clamp-2 !text-xl"><span className="link">{shortName(product)}</span></span>
        <span className="type-small mt-auto pt-1">
          {!one && "From "}{money(fromPrice(product))}
          {one && <span className="text-muted-foreground"> · {sizeLabel(size)}</span>}
          {one && size.units > 1 && <span className="block font-medium text-primary">Price for the {packName(product, size)}</span>}
        </span>
      </Link>
      {!one ? (
        <Link href={href} onClick={() => rememberCard({ section, slug: product.slug, image: product.image })} className={button}>Choose size</Link>
      ) : (
        <button type="button" disabled={!inStock(size)} onClick={() => add(product, size.ml, size.units)} aria-label={`Add ${product.name} to cart`} className={`${button} disabled:cursor-default disabled:opacity-50`}>
          {inStock(size) ? <><Plus className="size-4" /> Add</> : "Out of stock"}
        </button>
      )}
    </article>
  );
}
