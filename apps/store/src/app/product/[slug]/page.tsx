import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import { brand } from "@/config/brand";
import { fromPrice, shortName } from "@/data/products";
import { findProducts } from "@/lib/catalog";
import { BuyBox } from "@/components/product/buy-box";
import { Gallery } from "@/components/product/gallery";
import { ProductCard } from "@/components/product/product-card";

const find = cache(async (slug: string) => (await findProducts({ slugs: [slug], perPage: 1 })).products[0]);

export async function generateMetadata({ params }: PageProps<"/product/[slug]">): Promise<Metadata> {
  // If the database cannot be reached, the page itself says so.
  const product = await find((await params).slug).catch(() => undefined);
  if (!product) return {};
  return {
    title: product.name,
    description: product.description || undefined,
    openGraph: { title: `${product.name} | ${brand.name}`, description: product.description || undefined },
  };
}

export default async function ProductPage({ params }: PageProps<"/product/[slug]">) {
  const product = await find((await params).slug);
  if (!product) notFound();

  // Four more from the same brand, topped up with others.
  const same = product.brand ? (await findProducts({ brand: product.brand, exclude: product.slug, sort: "featured", perPage: 4 })).products : [];
  const others = same.length < 4 ? (await findProducts({ exclude: product.slug, sort: "featured", perPage: 8 })).products : [];
  const related = [...same, ...others.filter((o) => !same.some((p) => p.slug === o.slug))].slice(0, 4);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description || undefined,
    brand: { "@type": "Brand", name: product.brand || brand.name },
    offers: { "@type": "Offer", price: fromPrice(product), priceCurrency: "GBP" },
  };

  const layers = [
    ["Top", product.notes.top],
    ["Heart", product.notes.heart],
    ["Base", product.notes.base],
  ].filter(([, notes]) => notes.length) as [string, string[]][];
  const facts = [...(product.family ? [["Family", [product.family, product.secondFamily].filter(Boolean).join(", ")]] : []), ...layers.map(([label, notes]) => [label, notes.join(", ")]), ...(product.categories.length ? [["For", product.categories.join(", ").replaceAll("For ", "")]] : [])];

  return (
    <div className="pt-18">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="shell grid gap-10 py-6 md:grid-cols-[1.15fr_1fr] lg:gap-20">
        <Gallery key={product.slug} product={product} />
        <div className="md:py-8">
          <nav aria-label="Breadcrumb" className="type-label mb-6 text-muted-foreground">
            <Link href="/shop" className="link">Shop</Link>
            {product.brand && <> / <Link href={`/shop?brand=${encodeURIComponent(product.brand)}`} className="link">{product.brand}</Link></>}
          </nav>
          <h1 className="type-h2">{shortName(product)}</h1>
          {product.line && <p className="type-h3 mt-3 text-primary">{product.line}</p>}
          <div className="mt-6">
            <BuyBox key={product.slug} product={product} sticky />
          </div>
          {product.description && <p className="mt-8 max-w-md text-muted-foreground">{product.description}</p>}

          {facts.length > 0 && <dl className="mt-8 border-t">
            {facts.map(([label, value]) => (
              <div key={label} className="grid grid-cols-[5.5rem_1fr] gap-4 border-b py-5">
                <dt className="eyebrow pt-0.5">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>}
          {product.howToWear && (
            <details className="group border-b">
              <summary className="type-label flex min-h-14 cursor-pointer list-none items-center justify-between">
                How to wear it
                <span aria-hidden className="type-body transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="type-small pb-5 text-muted-foreground">{product.howToWear}</p>
            </details>
          )}
        </div>
      </div>

      {related.length > 0 && (
      <section className="shell section-pad" aria-labelledby="related">
        <h2 id="related" className="type-h2 mb-10">You may also like</h2>
        <div className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4">
          {related.map((p) => <ProductCard key={p.slug} product={p} section="related" />)}
        </div>
      </section>
      )}
    </div>
  );
}
