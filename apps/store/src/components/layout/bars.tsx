import Link from "next/link";
import type { Site } from "@perfume/shared/site";
import { SiteLink } from "@/components/site-link";
import { menuLinks, type Extras } from "@/lib/menu";
import { SearchBox } from "./search-box";

/** The green bar above the header. Only while the owner has it on. */
export function OfferBar({ offer }: Pick<Site, "offer">) {
  if (!offer) return null;
  return (
    <aside aria-label="Offer" className="type-small bg-primary py-2 text-primary-foreground">
      <p className="shell text-center break-words">
        {offer.text}
        {offer.link && <> <SiteLink href={offer.link} className="ml-2 inline-block font-medium underline underline-offset-4">{offer.button}</SiteLink></>}
      </p>
    </aside>
  );
}

/** Under the header: the black menu, or on a phone the search box. There the menu is in the drawer. */
export function MenuBar({ categories, extras }: { categories: string[]; extras: Extras }) {
  return (
    <>
      <div className="relative z-30 border-b bg-background py-2.5 md:hidden"><div className="shell"><SearchBox /></div></div>
      <nav aria-label="Shop" className="bg-foreground text-background max-md:hidden">
        <ul className="shell flex flex-wrap justify-center gap-x-7 text-[0.8125rem] font-semibold tracking-[0.07em] uppercase lg:gap-x-11">
          {menuLinks(categories, extras).map((item) => <li key={item.href}><Link href={item.href} className={`link flex h-11 items-center ${item.sale ? "text-sale-on-dark" : ""}`}>{item.label}</Link></li>)}
        </ul>
      </nav>
    </>
  );
}

/** What the owner promises on every page, under the menu. Only while the owner has it on. */
export function TrustStrip({ texts }: { texts: string[] }) {
  if (!texts.length) return null;
  return (
    <div className="bg-soft text-[0.8125rem] font-medium">
      <ul aria-label="Good to know" className="shell grid grid-cols-2 gap-x-4 gap-y-1 py-2.5 text-center md:flex md:justify-around">
        {texts.map((t, i) => <li key={i} className="min-w-0 break-words max-md:last:odd:col-span-2">{t}</li>)}
      </ul>
    </div>
  );
}
