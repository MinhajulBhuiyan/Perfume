import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SlidersHorizontal } from "lucide-react";
import { Photo } from "@/components/product/photo";
import { ProductCard } from "@/components/product/product-card";
import { Pages } from "@/components/shop/pages";
import { RichText } from "@/components/rich-text";
import { findProducts, getBrands } from "@/lib/catalog";
import { isRemote } from "@/data/products";
import { main } from "@/lib/parts";
import { brandDescription, HIDDEN, pageMeta } from "@/lib/seo";

const PER_PAGE = 24;
const lastPage = (total: number) => Math.max(1, Math.ceil(total / PER_PAGE));
const pageOf = (v: unknown) => Math.min(10000, Math.max(1, Math.floor(Number(v) || 1)));
const find = async (slug: string) => (await getBrands()).find((b) => b.slug === slug);

export async function generateMetadata({ params, searchParams }: PageProps<"/brands/[slug]">): Promise<Metadata> {
  // If the database cannot be reached, the page itself says so.
  const brand = await find((await params).slug).catch(() => undefined);
  if (!brand) return {};
  const page = pageOf((await searchParams).page), more = page > 1 ? `, page ${page}` : "";
  const name = /perfume|parfum|fragrance/i.test(brand.name) ? brand.name : `${brand.name} perfumes`;
  const image = [brand.cover_image, brand.logo].find(isRemote);
  return {
    ...(await pageMeta({
      title: (brand.seo_title || name) + more,
      whole: !!brand.seo_title,
      description: `${page > 1 ? `Page ${page}. ` : ""}${await brandDescription(brand).catch(() => `Perfumes by ${brand.name}.`)}`,
      path: `/brands/${brand.slug}${page > 1 ? `?page=${page}` : ""}`,
      picture: image ? { url: image, alt: brand.name } : undefined,
    })),
    ...(page > lastPage(brand.total) ? { robots: HIDDEN } : {}),
  };
}

export default async function BrandPage({ params, searchParams }: PageProps<"/brands/[slug]">) {
  const brand = await main("brand page, the brand", find((await params).slug));
  if (!brand) notFound();
  const page = pageOf((await searchParams).page);
  const { products, total } = await main("brand page, its products", findProducts({ brand: brand.name, sort: "newest", page, perPage: PER_PAGE }));

  const facts = [[brand.city, brand.country, brand.region].filter(Boolean).join(", "), brand.type, brand.founded_year && `Founded in ${brand.founded_year}`].filter(Boolean);
  return (
    <div className="shell pt-26 pb-16 md:pb-24">
      <nav aria-label="Breadcrumb" className="type-label mb-6 text-muted-foreground">
        <Link href="/brands" className="link">Brands</Link>
      </nav>
      {brand.cover_image && <Photo src={brand.cover_image} alt="" sizes="100vw" className="mb-8 aspect-[2/1] w-full rounded-2xl md:aspect-[3/1]" />}
      <header className="flex flex-col gap-6 sm:flex-row sm:items-center sm:gap-10">
        {brand.logo && <Photo src={brand.logo} alt={`${brand.name} logo`} sizes="160px" style={{ backgroundColor: "#fff" }} className="size-32 shrink-0 rounded-2xl sm:size-40" imageClassName="object-contain p-3" />}
        <div>
          <h1 className="type-h1">{brand.name}</h1>
          {facts.length > 0 && <p className="mt-3 text-muted-foreground">{facts.join(" · ")}</p>}
          {/^https?:\/\//.test(brand.website) && <a href={brand.website} target="_blank" rel="noopener noreferrer" className="link type-label mt-4 inline-block">Brand website</a>}
        </div>
      </header>
      {brand.description && <p className="mt-8 max-w-2xl whitespace-pre-line">{brand.description}</p>}
      {([["story", "The story", "history"], ["heritage", "Heritage", "heritage"]] as const).map(([id, title, key]) => (brand[key] || brand.rich[key]) && (
        <section key={id} className="mt-8 max-w-2xl" aria-labelledby={id}>
          <h2 id={id} className="type-h3">{title}</h2>
          <RichText text={brand[key]} doc={brand.rich[key]} className="mt-3 text-muted-foreground" />
        </section>
      ))}

      <div className="mt-10 mb-6 flex flex-wrap items-center justify-between gap-3">
        <p className="type-small text-muted-foreground">{total} {total === 1 ? "perfume" : "perfumes"}</p>
        <Link href={`/shop?brand=${encodeURIComponent(brand.name)}`} className="chip flex items-center gap-2"><SlidersHorizontal className="size-4" /> Filter</Link>
      </div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-3 xl:grid-cols-4">
        {products.map((p) => <li key={p.slug}><ProductCard product={p} section="brand" /></li>)}
      </ul>
      <Pages page={page} pages={lastPage(total)} href={(n) => `/brands/${brand.slug}${n > 1 ? `?page=${n}` : ""}`} />
    </div>
  );
}
