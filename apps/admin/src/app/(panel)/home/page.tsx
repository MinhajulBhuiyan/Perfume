import type { Metadata } from "next";
import Link from "next/link";
import { categoryLabel } from "@perfume/shared";
import { getHome } from "@perfume/shared/server";
import { ADVERTS, categoryField, DEFAULTS, HEADINGS, TABS } from "@perfume/shared/site";
import { SiteForm } from "@/components/site-form";
import { requireSession } from "@/lib/session";
import { saveHomePage } from "@/lib/site-actions";
import { readOr } from "@/lib/site-read";

export const metadata: Metadata = { title: "Home page" };

const link = "underline underline-offset-4";

export default async function HomePage() {
  await requireSession();
  const { data, instead } = await readOr(getHome());
  return (
    <>
      <h1 className="text-2xl font-semibold">Home page</h1>
      <p className="mt-2 max-w-3xl text-sm text-ink-soft">
        From top to bottom, as in the shop. The big pictures at the top are under <Link href="/banners" className={link}>Banners</Link>, the brands and their logos under <Link href="/lists/brands" className={link}>Brands</Link>.
      </p>
      {instead ?? (
        <SiteForm
          sections={[
            ...TABS.map(({ key, title, about }) => ({ title: `Tab: ${title}`, about, fields: [], tab: key })),
            { title: "Round pictures", about: "Empty: the newest perfume of the category. Gift sets and Sale are in the shop only while there are such products.", fields: data!.categories.map((c) => categoryField(c, categoryLabel(c))) },
            ADVERTS,
            HEADINGS,
          ]}
          values={data!.values}
          now={DEFAULTS}
          tabs={{ chosen: data!.tabs, picks: data!.picks }}
          save={saveHomePage}
          button="Save home page"
        />
      )}
    </>
  );
}
