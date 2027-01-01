import type { Metadata } from "next";
import Link from "next/link";
import { ProductPhoto } from "@/components/product/photo";
import { findProducts, getLists } from "@/lib/catalog";

export const metadata: Metadata = { title: "Brands", description: "Browse perfumes by brand." };

export default async function BrandsPage() {
  const { brands } = await getLists();
  // One picture and the count for each brand: its newest perfume.
  const tiles = await Promise.all(brands.map(async (name) => ({ name, ...(await findProducts({ brand: name, sort: "newest", perPage: 1 })) })));
  return (
    <div className="shell pt-26 pb-16 md:pb-24">
      <h1 className="type-h1 mb-10">Brands</h1>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4">
        {tiles.map(({ name, products: [product], total }) => (
          <li key={name}>
            <Link href={`/shop?brand=${encodeURIComponent(name)}`} className="group block">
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
