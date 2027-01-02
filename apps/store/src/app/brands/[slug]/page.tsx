import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ShopBrand } from "@perfume/shared/server";
import { Photo } from "@/components/product/photo";
import { RichText } from "@/components/rich-text";
import type { ListPage } from "@/components/shop/filters";
import { isPlain, Listing, PER_PAGE, readFilters } from "@/components/shop/listing";
import { getBrands } from "@/lib/catalog";
import { isRemote } from "@/data/products";
import { main } from "@/lib/parts";
import { brandDescription, HIDDEN, pageMeta } from "@/lib/seo";

const find = async (slug: string) => (await getBrands()).find((b) => b.slug === slug);
const listOf = (brand: ShopBrand): ListPage => ({ path: `/brands/${brand.slug}`, title: brand.name, own: { brand: brand.name } });

export async function generateMetadata({ params, searchParams }: PageProps<"/brands/[slug]">): Promise<Metadata> {
  // If the database cannot be reached, the page itself says so.
  const brand = await find((await params).slug).catch(() => undefined);
  if (!brand) return {};
  const filters = readFilters(await searchParams, listOf(brand));
  const { page } = filters, more = page > 1 ? `, page ${page}` : "";
  const name = /perfume|parfum|fragrance/i.test(brand.name) ? brand.name : `${brand.name} perfumes`;
  const image = [brand.cover_image, brand.logo].find(isRemote);
  const meta = await pageMeta({
    title: (brand.seo_title || name) + more,
    whole: !!brand.seo_title,
    description: `${page > 1 ? `Page ${page}. ` : ""}${await brandDescription(brand).catch(() => `Perfumes by ${brand.name}.`)}`,
    path: `/brands/${brand.slug}${page > 1 ? `?page=${page}` : ""}`,
    picture: image ? { url: image, alt: brand.name } : undefined,
  });
  if (!isPlain(filters, listOf(brand))) return { ...meta, alternates: undefined, robots: HIDDEN };
  return page > Math.max(1, Math.ceil(brand.total / PER_PAGE)) ? { ...meta, robots: HIDDEN } : meta;
}

export default async function BrandPage({ params, searchParams }: PageProps<"/brands/[slug]">) {
  const brand = await main("brand page, the brand", find((await params).slug));
  if (!brand) notFound();
  const facts = [[brand.city, brand.country, brand.region].filter(Boolean).join(", "), brand.type, brand.founded_year && `Founded in ${brand.founded_year}`].filter(Boolean);
  const stories = ([["story", "The story", "history"], ["heritage", "Heritage", "heritage"]] as const).filter(([, , key]) => brand[key] || brand.rich[key]);
  const head = (
    <header className="shell pt-6 pb-5 md:pt-10 md:pb-8">
      <nav aria-label="Breadcrumb" className="type-small mb-4 text-muted-foreground">
        <Link href="/brands" className="link">Brands</Link>
      </nav>
      {brand.cover_image && <Photo src={brand.cover_image} alt="" sizes="100vw" className="mb-6 aspect-[2/1] w-full md:mb-8 md:aspect-[3/1]" />}
      <div className="flex items-center gap-5 md:gap-10">
        {brand.logo && <Photo src={brand.logo} alt={`${brand.name} logo`} sizes="160px" className="size-24 shrink-0 border md:size-36" imageClassName="object-contain p-3" />}
        <div className="min-w-0">
          <h1 className="type-h1 break-words">{brand.name}</h1>
          {facts.length > 0 && <p className="mt-2 text-muted-foreground">{facts.join(" · ")}</p>}
          {/^https?:\/\//.test(brand.website) && <a href={brand.website} target="_blank" rel="noopener noreferrer" className="link type-label mt-3 inline-block">Brand website</a>}
        </div>
      </div>
      {brand.description && <p className="mt-5 max-w-2xl whitespace-pre-line text-muted-foreground">{brand.description}</p>}
    </header>
  );
  const foot = stories.length > 0 && (
    <div className="mt-10 grid gap-8 border-t pt-10 md:mt-14 md:grid-cols-2 md:gap-14">
      {stories.map(([id, title, key]) => (
        <section key={id} className="max-w-2xl" aria-labelledby={id}>
          <h2 id={id} className="type-section">{title}</h2>
          <RichText text={brand[key]} doc={brand.rich[key]} className="mt-3 text-muted-foreground" />
        </section>
      ))}
    </div>
  );
  const page = listOf(brand);
  return <Listing page={page} filters={readFilters(await searchParams, page)} head={head} foot={foot} />;
}
