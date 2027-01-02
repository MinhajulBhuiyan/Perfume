import type { Metadata } from "next";
import Link from "next/link";
import { getBanners } from "@perfume/shared/server";
import { ukToday } from "@perfume/shared/site";
import { BannerList } from "@/components/banner-list";
import { requireSession } from "@/lib/session";
import { readOr } from "@/lib/site-read";

export const metadata: Metadata = { title: "Banners" };

export default async function BannersPage({ searchParams }: PageProps<"/banners">) {
  await requireSession();
  const { saved } = await searchParams;
  const { data, instead } = await readOr(getBanners());
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Banners</h1>
        {data && <Link href="/banners/new" className="btn">Add banner</Link>}
      </div>
      <p className="mt-2 max-w-3xl text-sm text-ink-soft">A banner is on the home page, under the main picture. The shop shows one at a time, and a change is there within a minute.</p>
      {saved && <p role="status" className="mt-4 rounded-lg bg-blush px-4 py-3 text-sm">Saved.</p>}
      {instead ?? <BannerList banners={data!} today={ukToday()} />}
    </>
  );
}
