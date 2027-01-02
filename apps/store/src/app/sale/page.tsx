import type { Metadata } from "next";
import { EmptyList } from "@/components/shop/empty-list";
import type { ListPage } from "@/components/shop/filters";
import { isPlain, Listing, PER_PAGE, readFilters } from "@/components/shop/listing";
import { getSale } from "@/lib/catalog";
import { main } from "@/lib/parts";
import { HIDDEN, pageMeta } from "@/lib/seo";

/** What has a sale price that the owner entered. */
const SALE: ListPage = { path: "/sale", title: "Sale", own: { sale: true } };

export async function generateMetadata({ searchParams }: PageProps<"/sale">): Promise<Metadata> {
  // If the database cannot be reached, the page itself says so.
  const found = await getSale().catch(() => []);
  const filters = readFilters(await searchParams, SALE);
  const more = filters.page > 1 ? filters.page : 0;
  const meta = await pageMeta({ title: `Perfume sale${more ? `, page ${more}` : ""}`, description: `${more ? `Page ${more}. ` : ""}${found.length} ${found.length === 1 ? "product" : "products"} with a lower price now.`, path: `/sale${more ? `?page=${more}` : ""}` });
  return found.length && isPlain(filters, SALE) && found.length > (filters.page - 1) * PER_PAGE ? meta : { ...meta, alternates: undefined, robots: HIDDEN };
}

export default async function SalePage({ searchParams }: PageProps<"/sale">) {
  const found = await main("sale, is there anything", getSale());
  if (!found.length) return <EmptyList title="Sale">Nothing is on sale just now.</EmptyList>;
  return <Listing page={SALE} filters={readFilters(await searchParams, SALE)} />;
}
