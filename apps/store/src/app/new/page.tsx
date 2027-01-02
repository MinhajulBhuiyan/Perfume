import Link from "next/link";
import { ProductCard } from "@/components/product/product-card";
import { EmptyList } from "@/components/shop/empty-list";
import { getNew, getSite } from "@/lib/catalog";
import { main } from "@/lib/parts";
import { pageMeta } from "@/lib/seo";

const MOST = 24;

export const generateMetadata = async () => pageMeta({ title: "New in", description: `The newest perfumes at ${(await getSite()).name} in the UK.`, path: "/new" });

export default async function NewPage() {
  const products = await main("new, the newest products", getNew(MOST));
  if (!products.length) return <EmptyList title="New in">There is nothing here just now.</EmptyList>;
  return (
    <div className="shell pt-6 pb-10 md:pt-10 md:pb-14">
      <h1 className="type-h1 mb-6 md:mb-8">New in</h1>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5 xl:grid-cols-4">
        {products.map((p) => <li key={p.slug}><ProductCard product={p} /></li>)}
      </ul>
      <p className="mt-10 text-center"><Link href="/shop" className="btn btn-line">See all perfumes</Link></p>
    </div>
  );
}
