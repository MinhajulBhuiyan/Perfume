import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getBanner } from "@perfume/shared/server";
import { BANNER } from "@perfume/shared/site";
import { SiteForm } from "@/components/site-form";
import { requireSession } from "@/lib/session";
import { saveBannerForm } from "@/lib/site-actions";
import { readOr } from "@/lib/site-read";

export const metadata: Metadata = { title: "Edit banner" };

export default async function EditBannerPage({ params }: PageProps<"/banners/[id]">) {
  await requireSession();
  const { id } = await params;
  if (!/^\d{1,15}$/.test(id)) notFound();
  const { data, instead } = await readOr(getBanner(id), "0017_shop_front.sql");
  if (!instead && !data) notFound();
  return (
    <>
      <h1 className="text-2xl font-semibold">Edit banner</h1>
      {instead ?? <SiteForm sections={BANNER} values={data!} save={saveBannerForm.bind(null, id)} button="Save banner" back="/banners" />}
    </>
  );
}
