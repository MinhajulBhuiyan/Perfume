import type { Metadata } from "next";
import { EmptyList } from "@/components/shop/empty-list";
import type { ListPage } from "@/components/shop/filters";
import { isPlain, Listing, readFilters } from "@/components/shop/listing";
import { getGiftTypes, getSite } from "@/lib/catalog";
import { main } from "@/lib/parts";
import { HIDDEN, pageMeta } from "@/lib/seo";

/** What has the product type Gift Set, as the owner calls it. */
const gifting = (types: string[]): ListPage => ({ path: "/gifting", title: "Gifting", own: { types }, words: ["gift set", "gift sets"] });

export async function generateMetadata({ searchParams }: PageProps<"/gifting">): Promise<Metadata> {
  // If the database cannot be reached, the page itself says so.
  const found = await getGiftTypes().catch(() => []);
  const page = gifting(found);
  const filters = readFilters(await searchParams, page);
  const more = filters.page > 1 ? filters.page : 0;
  const meta = await pageMeta({ title: `Perfume gift sets${more ? `, page ${more}` : ""}`, description: `${more ? `Page ${more}. ` : ""}Perfume gift sets at ${(await getSite()).name} in the UK.`, path: `/gifting${more ? `?page=${more}` : ""}` });
  return found.length && isPlain(filters, page) ? meta : { ...meta, alternates: undefined, robots: HIDDEN };
}

export default async function GiftingPage({ searchParams }: PageProps<"/gifting">) {
  const found = await main("gifting, is there anything", getGiftTypes());
  if (!found.length) return <EmptyList title="Gifting">There are no gift sets just now.</EmptyList>;
  const page = gifting(found);
  return <Listing page={page} filters={readFilters(await searchParams, page)} />;
}
