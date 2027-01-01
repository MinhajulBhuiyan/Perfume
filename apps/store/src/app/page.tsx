import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Hero } from "@/components/home/hero";
import { Orvel } from "@/components/orvel/orvel-section";
import { ProductCard } from "@/components/product/product-card";
import { ProductPhoto } from "@/components/product/photo";
import type { Product } from "@/data/products";
import { findProducts, getBrands, getLists, getOrvelGroups } from "@/lib/catalog";

function Row({ id, title, href, products }: { id: string; title: string; href: string; products: Product[] }) {
  if (!products.length) return null;
  return (
    <section className="shell section-pad" aria-labelledby={id}>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <h2 id={id} className="type-h2">{title}</h2>
        <Link href={href} className="link type-label flex items-center gap-2 whitespace-nowrap">
          View all <ArrowRight className="size-4" />
        </Link>
      </div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4">
        {products.map((p) => <li key={p.slug}><ProductCard product={p} section={id} /></li>)}
      </ul>
    </section>
  );
}

export default async function Home() {
  const { categories: names } = await getLists();
  const [orvel, brands, newest, cheap, ...groups] = await Promise.all([
    getOrvelGroups(),
    getBrands(),
    // Featured products come first, then the newest.
    findProducts({ sort: "featured", perPage: 8 }),
    findProducts({ max: 10, sort: "featured", perPage: 4 }),
    ...names.map((category) => findProducts({ category, sort: "newest", perPage: 1 })),
  ]);
  const categories = names.map((name, i) => ({ name, total: groups[i].total, product: groups[i].products[0] })).filter((c) => c.product);

  return (
    <>
      <Hero />

      {categories.length > 0 && (
        <nav aria-label="Shop by category" className="shell pt-12 md:pt-16">
          <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {categories.map((c) => (
              <li key={c.name}>
                <Link href={`/shop?category=${encodeURIComponent(c.name)}`} className="group block text-center">
                  <ProductPhoto product={c.product} sizes="(min-width: 1024px) 25vw, 50vw" className="aspect-square overflow-hidden rounded-full" imageClassName="scale-[0.72] group-hover:scale-[0.76]" />
                  <span className="type-h3 mt-3 block"><span className="link">{c.name}</span></span>
                  <span className="type-small text-muted-foreground">{c.total} perfumes</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <Row id="new" title="New arrivals" href="/shop" products={newest.products} />
      {orvel.length > 0 && <Orvel groups={orvel} />}
      <Row id="cheap" title="£10 and under" href="/shop?max=10" products={cheap.products} />

      {brands.length > 0 && (
        <section id="brands" className="shell section-pad !pt-0 scroll-mt-24" aria-labelledby="brands-title">
          <h2 id="brands-title" className="type-h2 mb-10 text-center">Shop by brand</h2>
          <ul className="flex flex-wrap justify-center gap-2">
            {brands.map((b) => (
              <li key={b.slug}>
                <Link href={`/brands/${b.slug}`} className="chip flex items-center">{b.name}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
