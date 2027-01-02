import { DEFAULTS, NEW_IN, TABS } from "@perfume/shared/site";
import { Adverts, Brands, Circles, Ovals } from "@/components/home/sections";
import { Slider } from "@/components/home/slider";
import { HomeTabs } from "@/components/home/tabs";
import { brand } from "@/config/brand";
import { categoryLabel } from "@/data/products";
import { getBrands, getLists, getNewestOf, getOvals, getSite, getTabs } from "@/lib/catalog";
import { categoryHref, inOrder } from "@/lib/menu";
import { extra } from "@/lib/parts";
import { pageMeta } from "@/lib/seo";

export const generateMetadata = () => pageMeta({ description: brand.description, path: "/" });

/** A section without anything in it is not there, and the next one takes its place. */
export default async function Home() {
  const [lists, site] = await Promise.all([extra("home page, names of the categories", getLists()), getSite()]);
  const categories = inOrder(lists?.categories ?? []);
  const [chosen, newest, ovals, brands] = await Promise.all([
    extra("home page, new in, offers and best sellers", getTabs(site.tabs)),
    extra("home page, pictures of the categories", getNewestOf(categories)),
    extra("home page, ovals", getOvals()),
    extra("home page, brands", getBrands()),
  ]);
  // Every section here is an extra, but a page without any of them is not a page.
  if (!chosen && !ovals && !brands) {
    console.error("[shop] TRY AGAIN SHOWN: home page. Reason: none of its parts could be read");
    throw new Error("The home page could not be read.");
  }
  const tabs = TABS.map(({ key, title }) => ({ key, title, products: chosen?.[key] ?? [] })).filter((t) => t.products.length);
  const places = [
    ...categories.map((c, i) => ({ label: categoryLabel(c), href: categoryHref(c), picture: site.categories[c], product: newest?.[i] })),
    { label: NEW_IN, href: "/shop", picture: site.categories[NEW_IN], product: chosen?.new.find((p) => !newest?.some((n) => n?.slug === p.slug)) ?? chosen?.new[0] },
  ];
  const words = { ...DEFAULTS, ...site.home };

  return (
    <>
      <h1 className="sr-only">{site.name}</h1>
      <div className="space-y-10 pt-4 pb-10 md:space-y-14 md:pt-6 md:pb-14">
        {site.banners.length > 0 && <Slider banners={site.banners} />}
        {tabs.length > 0 && <HomeTabs tabs={tabs} />}
        {categories.length > 0 && <Circles places={places} />}
        {site.adverts.length > 0 && <Adverts adverts={site.adverts} />}
        {!!ovals?.length && <Ovals title={words.ovals_title} places={ovals} />}
        {!!brands?.length && <Brands title={words.brands_title} brands={brands} />}
      </div>
    </>
  );
}
