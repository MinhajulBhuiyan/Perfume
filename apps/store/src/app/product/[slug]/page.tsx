import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import type { Details } from "@perfume/shared/server";
import { brand } from "@/config/brand";
import { canBuy, inStock, isRemote, shortName, sizeLabel, type Product, type Size } from "@/data/products";
import { findProducts, getBrands, getProduct } from "@/lib/catalog";
import { BuyBox } from "@/components/product/buy-box";
import { Gallery } from "@/components/product/gallery";
import { Photo } from "@/components/product/photo";
import { PickedPicture } from "@/components/product/picked-picture";
import { ProductCard } from "@/components/product/product-card";

export async function generateMetadata({ params }: PageProps<"/product/[slug]">): Promise<Metadata> {
  // If the database cannot be reached, the page itself says so.
  const found = await getProduct((await params).slug).catch(() => undefined);
  if (!found) return {};
  const { product, details } = found;
  const description = details.meta_description || product.description || undefined;
  const picture = [details.social_image, product.image].find(isRemote);
  return {
    title: details.seo_title ? { absolute: details.seo_title } : product.name,
    description,
    keywords: details.keywords || undefined,
    alternates: details.canonical_url ? { canonical: details.canonical_url } : undefined,
    openGraph: { title: details.seo_title || `${product.name} | ${brand.name}`, description, images: picture },
  };
}

type Fact = [label: string, value: string];
const filled = (facts: Fact[]) => facts.filter(([, value]) => value);
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** "both" of a pair such as warm and fresh is said in full. */
const pair = (value: string, a: string, b: string) => (value === "both" || value === "mixed" ? `${a} and ${b}` : value);

/** The filled-in details, in groups. */
function groups(product: Product, d: Details): [title: string, facts: Fact[]][] {
  const weights = d.sizes.filter((s) => s.weight);
  return (
    [
      ["Scent", [
        ["Profile", d.scent_profile],
        ["Character", d.character],
        ["Main scent", d.dominant_scent],
        ["Intensity", d.intensity],
        ["Feels", capital([pair(d.warm_fresh, "warm", "fresh"), pair(d.sweet_dry, "sweet", "dry"), pair(d.light_heavy, "light", "heavy")].filter(Boolean).join(", "))],
        ["Time", capital(pair(d.day_night, "day", "night"))],
        ["Seasons", d.seasons.join(", ")],
        ["Occasions", d.occasions.join(", ")],
      ]],
      ["Specifications", [
        ["Concentration", d.concentration],
        ["Lasts", d.longevity],
        ["Strength", d.strength],
        ["Sillage", d.sillage],
        ["Projection", d.projection],
        ["Alcohol", d.alcohol_content],
        ["Alcohol free", d.alcohol_free === null ? "" : d.alcohol_free ? "Yes" : "No"],
        ["Made from", capital(pair(d.natural_synthetic, "natural", "synthetic"))],
        ["Ingredients", d.ingredients],
        ["Packaging", d.packaging],
        ["Weight", weights.map((s) => (product.sizes.length > 1 ? `${sizeLabel(s)}: ${s.weight} g` : `${s.weight} g`)).join(", ")],
      ]],
      ["Origin", [
        ["From", d.origin],
        ["Made in", d.made_in],
        ["Style", capital(d.style)],
      ]],
    ] as [string, Fact[]][]
  ).map(([title, facts]) => [title, filled(facts)] as [string, Fact[]]).filter(([, facts]) => facts.length);
}

const availability = (s: Size) => (s.discontinued ? "Discontinued" : !canBuy(s) ? "OutOfStock" : inStock(s) ? "InStock" : "BackOrder");

function Facts({ facts }: { facts: Fact[] }) {
  return facts.map(([label, value]) => (
    <div key={label} className="grid grid-cols-[8.5rem_1fr] gap-4 border-b py-5 last:border-b-0">
      <dt className="eyebrow pt-0.5">{label}</dt>
      <dd className="min-w-0 break-words whitespace-pre-line">{value}</dd>
    </div>
  ));
}

/** A part of the page that opens and closes. */
function Fold({ title, open, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="group border-b">
      <summary className="type-label flex min-h-14 cursor-pointer list-none items-center justify-between">
        {title}
        <span aria-hidden className="type-body transition-transform group-open:rotate-45">+</span>
      </summary>
      {children}
    </details>
  );
}

export default async function ProductPage({ params }: PageProps<"/product/[slug]">) {
  const found = await getProduct((await params).slug);
  if (!found) notFound();
  const { product, details } = found;

  // Four more: recommended ones first, then the same brand, then others.
  const more = (query: Parameters<typeof findProducts>[0]) => findProducts({ exclude: product.slug, sort: "best", perPage: 4, ...query }).then((r) => r.products);
  const own = product.brand || undefined;
  const [brands, ...lists] = await Promise.all([
    getBrands(),
    own ? more({ recommended: true, brand: own }) : [],
    more({ recommended: true }),
    own ? more({ brand: own }) : [],
    more({ perPage: 8 }),
  ]);
  const related = [...new Map(lists.flat().map((p) => [p.slug, p])).values()].slice(0, 4);
  const brandPage = brands.some((b) => b.slug === details.brand_slug);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description || undefined,
    image: isRemote(product.image) ? product.image : undefined,
    brand: { "@type": "Brand", name: product.brand || brand.name },
    offers: product.sizes.map((s) => ({ "@type": "Offer", name: sizeLabel(s), price: s.price, priceCurrency: "GBP", availability: `https://schema.org/${availability(s)}` })),
  };

  const facts = filled([
    ["Type", details.type],
    ["Family", [product.family, product.secondFamily].filter(Boolean).join(", ")],
    ["Top", product.notes.top.join(", ")],
    ["Heart", product.notes.heart.join(", ")],
    ["Base", product.notes.base.join(", ")],
    ["For", product.categories.join(", ").replaceAll("For ", "")],
    ["Collection", details.collections.join(", ")],
  ]);
  const stories = filled([
    ["How to wear it", product.howToWear],
    ["Story", details.story],
    ["Inspiration", details.inspiration],
    ["Scent journey", details.scent_journey],
    ["Why it is special", details.why_special],
    ["Goes well with", details.pairings],
    ["Origin story", details.origin_story],
    ["Typical of the region", details.regional_characteristics],
    ["Heritage", details.heritage],
    ["Cultural background", details.cultural_background],
  ]);

  return (
    <div className="pt-18">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <PickedPicture key={product.slug}>
        <div className="shell grid gap-10 py-6 md:grid-cols-[1.15fr_1fr] lg:gap-20">
          <Gallery product={product} />
          <div className="min-w-0 md:py-8">
            <nav aria-label="Breadcrumb" className="type-label mb-6 text-muted-foreground">
              <Link href="/shop" className="link">Shop</Link>
              {product.brand && <> / {brandPage ? <Link href={`/brands/${details.brand_slug}`} className="link">{product.brand}</Link> : product.brand}</>}
            </nav>
            <h1 className="type-h2">{shortName(product)}</h1>
            {product.line && <p className="type-h3 mt-3 text-primary">{product.line}</p>}
            <div className="mt-6">
              <BuyBox product={product} sticky />
            </div>
            {product.description && <p className="mt-8 max-w-md whitespace-pre-line text-muted-foreground">{product.description}</p>}
            {details.highlights.length > 0 && (
              <ul className="mt-6 list-disc space-y-1 pl-5">
                {details.highlights.map((h) => <li key={h}>{h}</li>)}
              </ul>
            )}
            {details.video_url && <a href={details.video_url} target="_blank" rel="noopener noreferrer" className="link type-label mt-6 inline-block">Watch the video</a>}

            {facts.length > 0 && <dl className="mt-8 border-y"><Facts facts={facts} /></dl>}
            {groups(product, details).map(([title, list]) => (
              <Fold key={title} title={title} open>
                <dl className="border-t"><Facts facts={list} /></dl>
              </Fold>
            ))}
            {stories.map(([title, text]) => (
              <Fold key={title} title={title}>
                <p className="type-small pb-5 break-words whitespace-pre-line text-muted-foreground">{text}</p>
              </Fold>
            ))}
          </div>
        </div>
      </PickedPicture>

      {details.story_images.length > 0 && (
        <ul className="shell grid grid-cols-2 gap-4 pt-10 md:grid-cols-3" aria-label={`More pictures of ${product.name}`}>
          {details.story_images.map((src) => <li key={src}><Photo src={src} alt="" sizes="(min-width: 768px) 33vw, 50vw" className="aspect-square rounded-2xl" /></li>)}
        </ul>
      )}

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
