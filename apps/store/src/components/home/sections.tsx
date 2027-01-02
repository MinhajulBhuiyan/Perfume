import Link from "next/link";
import type { Site } from "@perfume/shared/site";
import type { ShopBrand } from "@perfume/shared/server";
import { Photo, ProductPhoto } from "@/components/product/photo";
import { SiteLink } from "@/components/site-link";
import type { Product } from "@/data/products";

type Place = { label: string; href: string; picture?: string; product?: Product };

/** The round pictures of the categories: the owner's own, or else the newest perfume. */
export function Circles({ places }: { places: Place[] }) {
  // One that would be alone in the last row of a phone gets company.
  const width = places.length % 4 === 1 ? "w-[calc((100%-1.5rem)/3)]" : "w-[calc((100%-2.25rem)/4)]";
  return (
    <nav aria-label="Shop by category" className="shell">
      <ul className="flex flex-wrap justify-center gap-x-3 gap-y-5 md:gap-x-8">
        {places.map((c) => (
          <li key={c.href} className={`${width} max-w-31 md:w-31`}>
            <Link href={c.href} className="group block text-center">
              {c.picture || !c.product
                ? <Photo src={c.picture ?? ""} alt="" sizes="124px" className="aspect-square rounded-full border-2 border-foreground" />
                : <ProductPhoto product={c.product} sizes="124px" className="aspect-square rounded-full border-2 border-foreground" imageClassName="scale-[0.7]" />}
              <span className="type-label link mt-2 block !font-semibold">{c.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** One or two pictures of the owner. The words are in the picture. */
export function Adverts({ adverts }: Pick<Site, "adverts">) {
  return (
    <section aria-label="Adverts" className="shell">
      <ul className={`grid gap-3 md:gap-5 ${adverts.length > 1 ? "md:grid-cols-2" : ""}`}>
        {adverts.map((a) => {
          const picture = <Photo src={a.picture} alt={a.alt} sizes="(min-width: 768px) 50vw, 100vw" className="aspect-[582/280] w-full" />;
          return <li key={a.picture}>{a.link ? <SiteLink href={a.link} className="block">{picture}</SiteLink> : picture}</li>;
        })}
      </ul>
    </section>
  );
}

/** The fragrance families in ovals. They stand still; each opens the perfumes of its family. */
export function Ovals({ title, places }: { title: string; places: Place[] }) {
  return (
    <section aria-labelledby="ovals" className="bg-soft py-10 md:py-12">
      <div className="shell">
        <h2 id="ovals" className="type-h2 text-center">{title}</h2>
        <ul className="mt-6 flex flex-wrap justify-center gap-x-4 gap-y-7 md:gap-x-8">
          {places.map((o, i) => (
            <li key={o.href} className="w-[calc((100%-1rem)/2)] max-w-60 md:w-[calc((100%-6rem)/4)]">
              <Link href={o.href} className="group block text-center">
                {/* Product photos have a white background: multiplied, it takes the colour of the oval. */}
                <span className={`isolate block aspect-[240/340] overflow-hidden rounded-[50%] border-2 bg-border ${i % 2 ? "border-primary" : "border-foreground"}`}>
                  {o.product && <ProductPhoto product={o.product} sizes="240px" className="size-full !bg-transparent mix-blend-multiply" imageClassName="scale-[0.82]" />}
                </span>
                <span className="link mt-3 block font-semibold">{o.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Every brand with something for sale: its logo, or its name. */
export function Brands({ title, brands }: { title: string; brands: ShopBrand[] }) {
  return (
    <section aria-labelledby="brands" className="shell">
      <h2 id="brands" className="type-section text-center md:!text-lg md:!tracking-[0.2em]">{title}</h2>
      <ul className="mt-5 flex flex-wrap items-center justify-center gap-x-7 gap-y-2 md:gap-x-11">
        {brands.map((b) => (
          <li key={b.slug}>
            <Link href={`/brands/${b.slug}`} className="link flex min-h-11 items-center text-center text-[0.9375rem] font-semibold uppercase md:text-lg">
              {b.logo ? <Photo src={b.logo} alt={b.name} sizes="120px" className="h-12 w-30" imageClassName="object-contain" /> : b.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
