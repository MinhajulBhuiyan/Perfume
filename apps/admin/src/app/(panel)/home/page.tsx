import type { Metadata } from "next";
import { categoryLabel } from "@perfume/shared";
import { getHome } from "@perfume/shared/server";
import { categoryField, DEFAULTS, HOME } from "@perfume/shared/site";
import { FEATURED_SECTION } from "@/components/featured-section";
import { SiteForm } from "@/components/site-form";
import { requireSession } from "@/lib/session";
import { saveHomePage } from "@/lib/site-actions";
import { readOr } from "@/lib/site-read";

export const metadata: Metadata = { title: "Home page" };

export default async function HomePage() {
  await requireSession();
  const { data, instead } = await readOr(getHome());
  const [main, headings] = HOME;
  return (
    <>
      <h1 className="text-2xl font-semibold">Home page</h1>
      {instead ?? (
        <SiteForm
          sections={[main, FEATURED_SECTION, headings, { title: "Category pictures", about: "The round pictures under the main picture. Empty: the newest perfume of the category, as now.", fields: data!.categories.map((c) => categoryField(c, categoryLabel(c))) }]}
          values={data!.values}
          now={DEFAULTS}
          featured={{ chosen: data!.featured, picks: data!.picks, collections: data!.collections }}
          save={saveHomePage}
          button="Save home page"
        />
      )}
    </>
  );
}
