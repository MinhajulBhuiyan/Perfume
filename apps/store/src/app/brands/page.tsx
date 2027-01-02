import type { Metadata } from "next";
import Link from "next/link";
import { ProductPhoto } from "@/components/product/photo";
import { getBrandPictures, getBrands } from "@/lib/catalog";
import { brand } from "@/config/brand";
import { extra, main } from "@/lib/parts";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const brands = await getBrands().catch(() => []);
  const names = brands.slice(0, 5).map((b) => b.name).join(", ");
  return pageMeta({ title: "Perfume brands", path: "/brands", description: names ? `The ${brands.length} perfume brands at ${brand.name} in the UK, such as ${names}.` : "Browse perfumes by brand." });
}

export default async function BrandsPage() {
  const brands = await main("Brands page, the list of brands", getBrands());
  // One picture for each brand: its newest perfume.
  const pictures = await extra("Brands page, pictures of the brands", getBrandPictures(brands.map((b) => b.name)));
  const tiles = brands.map((b, i) => ({ ...b, product: pictures?.[i] }));
  return (
    <div className="shell pt-26 pb-16 md:pb-24">
      <h1 className="type-h1 mb-10">Brands</h1>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4">
        {tiles.map(({ name, slug, product, total }) => (
          <li key={slug}>
            <Link href={`/brands/${slug}`} className="group block">
              {product && <ProductPhoto product={product} sizes="(min-width: 1024px) 25vw, 50vw" className="aspect-square overflow-hidden rounded-2xl" imageClassName="group-hover:scale-[1.04]" />}
              <span className="type-h3 mt-3 block !text-xl"><span className="link">{name}</span></span>
              <span className="type-small text-muted-foreground">{total} {total === 1 ? "perfume" : "perfumes"}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
