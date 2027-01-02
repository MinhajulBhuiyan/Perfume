import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DEFAULTS } from "@perfume/shared/site";
import { Banner } from "@/components/home/banner";
import { Hero } from "@/components/home/hero";
import { Orvel } from "@/components/orvel/orvel-section";
import { ProductCard } from "@/components/product/product-card";
import { Photo, ProductPhoto } from "@/components/product/photo";
import { categoryLabel, type Product } from "@/data/products";
import { getBrands, getFeatured, getLists, getOrvelGroups, getShelves, getSite } from "@/lib/catalog";
import { extra } from "@/lib/parts";
import { pageMeta } from "@/lib/seo";
import { brand } from "@/config/brand";

export const generateMetadata = () => pageMeta({ description: brand.description, path: "/" });

function Row({ id, title, href, products }: { id: string; title: string; href?: string; products: Product[] }) {
  if (!products.length) return null;
  return (
    <section className="shell section-pad" aria-labelledby={id}>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <h2 id={id} className="type-h2">{title}</h2>
        {href && (
          <Link href={href} className="link type-label flex items-center gap-2 whitespace-nowrap">
            View all <ArrowRight className="size-4" />
          </Link>
        )}
      </div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4">
        {products.map((p) => <li key={p.slug}><ProductCard product={p} section={id} /></li>)}
      </ul>
    </section>
  );
}

export default async function Home() {
  const [lists, site] = await Promise.all([extra("home page, names of the categories", getLists()), getSite()]);
  const [shelves, orvel, brands, featured] = await Promise.all([
    extra("home page, new arrivals, £10 and under and category pictures", getShelves(lists?.categories ?? [])),
    extra("home page, oval section", getOrvelGroups()),
    extra("home page, brands", getBrands()),
    extra("home page, featured row", getFeatured(site.featured)),
  ]);
  // Every section here is an extra, but a page without any of them is not a page.
  if (!shelves && !orvel && !brands) {
    console.error("[shop] TRY AGAIN SHOWN: home page. Reason: none of its parts could be read");
    throw new Error("The home page could not be read.");
  }
  const categories = shelves?.categories ?? [];
  const words = { ...DEFAULTS, ...site.home };
  const { collection } = site.featured;

  return (
    <>
      <Hero words={words} />
      {site.banner && <Banner banner={site.banner} />}

      {categories.length > 0 && (
        <nav aria-label="Shop by category" className="shell pt-12 md:pt-16">
          <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {categories.map((c) => (
              <li key={c.name}>
                <Link href={`/shop?category=${encodeURIComponent(c.name)}`} className="group block text-center">
                  {site.categories[c.name] ? <Photo src={site.categories[c.name]} alt="" sizes="(min-width: 1024px) 25vw, 50vw" className="aspect-square rounded-full" imageClassName="group-hover:scale-[1.04]" />
                  : <ProductPhoto product={c.product} sizes="(min-width: 1024px) 25vw, 50vw" className="aspect-square overflow-hidden rounded-full" imageClassName="scale-[0.72] group-hover:scale-[0.76]" />}
                  <span className="type-h3 mt-3 block"><span className="link">{categoryLabel(c.name)}</span></span>
                  <span className="type-small text-muted-foreground">{c.total} perfumes</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <Row id="featured" title={words.featured_title} href={site.featured.products.length || !collection ? undefined : `/shop?collection=${encodeURIComponent(collection)}`} products={featured ?? []} />
      <Row id="new" title={words.new_title} href="/shop" products={shelves?.newest ?? []} />
      {orvel && orvel.length > 0 && <Orvel groups={orvel} />}
      <Row id="cheap" title={words.cheap_title} href="/shop?max=10" products={shelves?.cheap ?? []} />

      {brands && brands.length > 0 && (
        <section id="brands" className="shell section-pad !pt-0 scroll-mt-24" aria-labelledby="brands-title">
          <h2 id="brands-title" className="type-h2 mb-10 text-center">{words.brands_title}</h2>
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
