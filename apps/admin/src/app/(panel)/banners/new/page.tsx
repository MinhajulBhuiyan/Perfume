import type { Metadata } from "next";
import { BANNER } from "@perfume/shared/site";
import { SiteForm } from "@/components/site-form";
import { requireSession } from "@/lib/session";
import { saveBannerForm } from "@/lib/site-actions";

export const metadata: Metadata = { title: "Add banner" };

export default async function NewBannerPage() {
  await requireSession();
  return (
    <>
      <h1 className="text-2xl font-semibold">Add banner</h1>
      <SiteForm sections={BANNER} values={{ position: "1" }} save={saveBannerForm.bind(null, null)} button="Save banner" back="/banners" />
    </>
  );
}
