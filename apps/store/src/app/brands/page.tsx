import type { Metadata } from "next";
import Link from "next/link";
import { Photo, ProductPhoto } from "@/components/product/photo";
import { getBrandPictures, getBrands, getSite } from "@/lib/catalog";
import { extra, main } from "@/lib/parts";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const brands = await getBrands().catch(() => []);
  const names = brands.slice(0, 5).map((b) => b.name).join(", ");
  return pageMeta({ title: "Perfume brands", path: "/brands", description: names ? `The ${brands.length} perfume brands at ${(await getSite()).name} in the UK, such as ${names}.` : "Browse perfumes by brand." });
}

export default async function BrandsPage() {
  const brands = await main("Brands page, the list of brands", getBrands());
  // One picture for each brand: its newest perfume.
  const pictures = await extra("Brands page, pictures of the brands", getBrandPictures(brands.map((b) => b.name)));
  const tiles = brands.map((b, i) => ({ ...b, product: pictures?.[i] }));
  return (
    <div className="shell pt-6 pb-10 md:pt-10 md:pb-14">
      <h1 className="type-h1 mb-6 md:mb-8">Brands</h1>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5 xl:grid-cols-4">
        {tiles.map(({ name, slug, logo, product, total }) => (
          <li key={slug}>
            <Link href={`/brands/${slug}`} className="group flex h-full flex-col border p-3 text-center md:p-5">
              {logo
                ? <Photo src={logo} alt="" sizes="(min-width: 1280px) 22vw, 45vw" className="aspect-[6/5] w-full" imageClassName="object-contain p-4" />
                : product && <ProductPhoto product={product} sizes="(min-width: 1280px) 22vw, 45vw" className="aspect-[6/5] w-full" />}
              <span className="link mt-3 text-sm font-semibold break-words uppercase md:text-base">{name}</span>
              <span className="mt-1 text-[0.8125rem] text-muted-foreground">{total} {total === 1 ? "perfume" : "perfumes"}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
