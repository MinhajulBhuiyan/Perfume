import type { Metadata } from "next";
import { getTop } from "@perfume/shared/server";
import { TOP } from "@perfume/shared/site";
import { SiteForm } from "@/components/site-form";
import { requireSession } from "@/lib/session";
import { saveTopPage } from "@/lib/site-actions";
import { readOr } from "@/lib/site-read";

export const metadata: Metadata = { title: "Offer bar and trust strip" };

export default async function TopPage() {
  await requireSession();
  const { data, instead } = await readOr(getTop(), "0017_shop_front.sql");
  return (
    <>
      <h1 className="text-2xl font-semibold">Offer bar and trust strip</h1>
      {instead ?? <SiteForm sections={TOP} values={data!} save={saveTopPage} button="Save" />}
    </>
  );
}
