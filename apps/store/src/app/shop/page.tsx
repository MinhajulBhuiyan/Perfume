import type { Metadata } from "next";
import { ShopView } from "@/components/shop/shop-view";
import { families } from "@/data/products";

export const metadata: Metadata = {
  title: "Shop all perfumes",
  description: "Browse oud, floral, woody and fresh perfumes. Filter by family and price.",
};

export default async function ShopPage({ searchParams }: PageProps<"/shop">) {
  const { family } = await searchParams;
  const initial = families.find((f) => f.name === family)?.name;
  return <ShopView key={initial ?? "all"} initialFamily={initial} />;
}
