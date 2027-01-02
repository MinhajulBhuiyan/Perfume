import type { Metadata } from "next";
import { getBusiness } from "@perfume/shared/server";
import { BUSINESS, DEFAULTS } from "@perfume/shared/site";
import { SiteForm } from "@/components/site-form";
import { requireSession } from "@/lib/session";
import { saveWebsite } from "@/lib/site-actions";
import { readOr } from "@/lib/site-read";

export const metadata: Metadata = { title: "Website settings" };

export default async function WebsitePage() {
  await requireSession();
  const { data, instead } = await readOr(getBusiness());
  return (
    <>
      <h1 className="text-2xl font-semibold">Website settings</h1>
      {instead ?? <SiteForm sections={BUSINESS} values={data!} now={DEFAULTS} save={saveWebsite} button="Save settings" />}
    </>
  );
}
