import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import type { Details } from "@perfume/shared/server";
import { categoryLabel, isRemote, photoText, shortName, sizeLabel, type Product } from "@/data/products";
import { findProducts, getBrands, getProduct, getRelated } from "@/lib/catalog";
import { extra, main } from "@/lib/parts";
import { pageMeta, productData, productDescription } from "@/lib/seo";
import { CompareButton } from "@/components/compare/compare-button";
import { BuyBox } from "@/components/product/buy-box";
import { Gallery } from "@/components/product/gallery";
import { Photo } from "@/components/product/photo";
import { PickedPicture } from "@/components/product/picked-picture";
import { ProductRow } from "@/components/product/product-row";
import { RecentlyViewed } from "@/components/product/recent";
import { RichText } from "@/components/rich-text";

export async function generateMetadata({ params }: PageProps<"/product/[slug]">): Promise<Metadata> {
  // If the database cannot be reached, the page itself says so.
  const found = await getProduct((await params).slug).catch(() => null);
  if (found === undefined) notFound();
  if (!found) return {};
  const { product, details } = found;
  const picture = [details.social_image, product.image].find(isRemote);
  return {
    ...(await pageMeta({
      title: details.seo_title || product.name,
      whole: !!details.seo_title,
      description: await productDescription(product, details),
      path: `/product/${product.slug}`,
      canonical: details.canonical_url,
      picture: picture ? { url: picture, alt: photoText(product) } : undefined,
    })),
    keywords: details.keywords || undefined,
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
  const found = await main("product page, the product", getProduct((await params).slug));
  if (!found) notFound();
  const { product, details } = found;

  // Similar ones share its family or notes. Then four more: recommended ones first, then the same brand, then others.
  const [brands, similar, others] = await Promise.all([
    extra("product page, link to the brand", getBrands()),
    extra("product page, similar fragrances", findProducts({ exclude: product.slug, like: product.slug, sort: "newest", perPage: 8 })),
    extra("product page, you may also like", getRelated(product.slug, product.brand)),
  ]);
  const alike = similar?.products.slice(0, 4) ?? [];
  const related = (others ?? []).filter((p) => !alike.some((s) => s.slug === p.slug)).slice(0, 4);
  const brandPage = brands?.some((b) => b.slug === details.brand_slug);

  const data = productData(product, details);

  const facts = filled([
    ["Type", details.type],
    ["Family", [product.family, product.secondFamily].filter(Boolean).join(", ")],
    ["Top", product.notes.top.join(", ")],
    ["Heart", product.notes.heart.join(", ")],
    ["Base", product.notes.base.join(", ")],
    ["For", product.categories.map(categoryLabel).join(", ")],
    ["Collection", details.collections.join(", ")],
  ]);
  const stories = (
    [
      ["Story", "story"],
      ["Inspiration", "inspiration"],
      ["Scent journey", "scent_journey"],
      ["Why it is special", "why_special"],
      ["Goes well with", "pairings"],
      ["Origin story", "origin_story"],
      ["Typical of the region", "regional_characteristics"],
      ["Heritage", "heritage"],
      ["Cultural background", "cultural_background"],
    ] as const
  ).filter(([, key]) => details[key] || details.rich[key]); // one with only a picture has no words

  return (
    <div className="pt-18">
      {data && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />}
      <PickedPicture key={`pictures-${product.slug}`}>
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
              <CompareButton product={product} className="mt-3" />
            </div>
            {product.description && <p className="mt-8 max-w-md whitespace-pre-line text-muted-foreground">{product.description}</p>}
            {details.highlights.length > 0 && (
              <ul className="mt-6 list-disc space-y-1 pl-5">
                {details.highlights.map((h, i) => <li key={i}>{h}</li>)}
              </ul>
            )}
            {details.video_url && <a href={details.video_url} target="_blank" rel="noopener noreferrer" className="link type-label mt-6 inline-block">Watch the video</a>}

            {facts.length > 0 && <dl className="mt-8 border-y"><Facts facts={facts} /></dl>}
            {groups(product, details).map(([title, list]) => (
              <Fold key={title} title={title} open>
                <dl className="border-t"><Facts facts={list} /></dl>
              </Fold>
            ))}
            {product.howToWear && (
              <Fold title="How to wear it">
                <RichText text={product.howToWear} className="type-small pb-5 text-muted-foreground" />
              </Fold>
            )}
            {stories.map(([title, key]) => (
              <Fold key={key} title={title}>
                <RichText text={details[key]} doc={details.rich[key]} className="type-small pb-5 text-muted-foreground" />
              </Fold>
            ))}
          </div>
        </div>
      </PickedPicture>

      {details.story_images.length > 0 && (
        <ul className="shell grid grid-cols-2 gap-4 pt-10 md:grid-cols-3" aria-label={`More pictures of ${product.name}`}>
          {details.story_images.map((src, i) => <li key={i}><Photo src={src} alt={photoText(product, `${i + 1} of ${details.story_images.length} about it`)} sizes="(min-width: 768px) 33vw, 50vw" className="aspect-square rounded-2xl" /></li>)}
        </ul>
      )}

      <ProductRow id="similar" title="Similar fragrances" products={alike} />
      <ProductRow id="related" title="You may also like" products={related} />
      <RecentlyViewed key={`recent-${product.slug}`} slug={product.slug} />
    </div>
  );
}
