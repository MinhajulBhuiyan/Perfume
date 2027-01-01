import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { brand } from "@/config/brand";
import { fromPrice, getProduct, products } from "@/data/products";
import { BuyBox } from "@/components/product/buy-box";
import { Gallery } from "@/components/product/gallery";
import { ProductCard } from "@/components/product/product-card";

export const generateStaticParams = () => products.map((p) => ({ slug: p.slug }));

export async function generateMetadata({ params }: PageProps<"/product/[slug]">): Promise<Metadata> {
  const product = getProduct((await params).slug);
  if (!product) return {};
  return {
    title: product.name,
    description: product.description,
    openGraph: { title: `${product.name} | ${brand.name}`, description: product.description },
  };
}

export default async function ProductPage({ params }: PageProps<"/product/[slug]">) {
  const product = getProduct((await params).slug);
  if (!product) notFound();

  const related = [...products]
    .filter((p) => p.slug !== product.slug)
    .sort((a, b) => Number(b.family === product.family) - Number(a.family === product.family))
    .slice(0, 4);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    brand: { "@type": "Brand", name: brand.name },
    offers: { "@type": "Offer", price: fromPrice(product), priceCurrency: "GBP" },
  };

  const layers = [
    ["Top", product.notes.top],
    ["Heart", product.notes.heart],
    ["Base", product.notes.base],
  ] as const;

  return (
    <div className="pt-18">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="shell grid gap-10 py-6 md:grid-cols-[1.15fr_1fr] lg:gap-20">
        <Gallery key={product.slug} product={product} />
        <div className="md:py-8">
          <nav aria-label="Breadcrumb" className="mb-6 text-sm text-muted-foreground">
            <Link href="/shop" className="hover:text-foreground">Shop</Link> /{" "}
            <Link href={`/shop?family=${product.family}`} className="hover:text-foreground">{product.family}</Link>
          </nav>
          <h1 className="headline text-6xl lg:text-7xl">{product.name}</h1>
          <p className="font-display mt-3 text-xl text-highlight italic">{product.line}</p>
          <p className="mt-6 mb-8 max-w-md text-muted-foreground">{product.description}</p>
          <BuyBox key={product.slug} product={product} sticky />

          <dl className="mt-10 border-t">
            {layers.map(([label, notes]) => (
              <div key={label} className="grid grid-cols-[5rem_1fr] gap-4 border-b py-5">
                <dt className="eyebrow pt-1.5">{label}</dt>
                <dd className="font-display text-xl">{notes.join(", ")}</dd>
              </div>
            ))}
          </dl>
          {[
            ["How to wear it", "Spray on pulse points from about 15 cm. Let it dry without rubbing."],
            ["Delivery and returns", "To be confirmed with the company before launch."],
          ].map(([title, body]) => (
            <details key={title} className="group border-b">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between">
                {title}
                <span aria-hidden className="text-xl transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="pb-5 text-sm text-muted-foreground">{body}</p>
            </details>
          ))}
        </div>
      </div>

      <section className="shell py-20" aria-labelledby="related">
        <h2 id="related" className="headline mb-10 text-4xl sm:text-5xl">You may also like</h2>
        <div className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4">
          {related.map((p) => <ProductCard key={p.slug} product={p} />)}
        </div>
      </section>
    </div>
  );
}
