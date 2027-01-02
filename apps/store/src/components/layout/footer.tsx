import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { waNumber, type Site } from "@perfume/shared/site";
import { contactRows, socialLinks } from "@/components/contact-details";
import { brand } from "@/config/brand";
import { categoryLabel } from "@/data/products";

export function Footer({ brands, categories, selling, site }: { brands: number; categories: string[]; selling: boolean; site: Site & { tagline: string } }) {
  const { business, pages } = site;
  const contact = contactRows(business);
  const social = socialLinks(business);
  const whatsapp = waNumber(business.whatsapp ?? "") || brand.whatsapp;
  return (
    <>
      <footer className="border-t pt-16 pb-24 md:pt-24">
        <div className={`shell grid gap-10 ${pages.length ? "md:grid-cols-[2fr_1fr_1fr_1fr]" : "md:grid-cols-[2fr_1fr_1fr]"}`}>
          <div>
            <p className="type-h3">{site.tagline}.</p>
            <p className="type-small mt-4 max-w-sm text-muted-foreground">
              {brands ? `Perfumes from ${brands} brands. ` : ""}{!selling && "Online checkout is not open yet."}
            </p>
            {contact.length > 0 && <ul aria-label="Contact" className="type-small mt-6 space-y-2">{contact.map(({ label, value }) => <li key={label}><span className="sr-only">{label}: </span>{value}</li>)}</ul>}
            {social.length > 0 && <ul aria-label="Social media" className="type-small mt-6 flex flex-wrap gap-x-5 gap-y-2">{social.map((link) => <li key={link.key}>{link}</li>)}</ul>}
          </div>
          <nav aria-label="Shop">
            <p className="eyebrow mb-4">Shop</p>
            <ul className="type-small space-y-3">
              <li><Link href="/shop" className="link">All perfumes</Link></li>
              <li><Link href="/brands" className="link">Brands</Link></li>
              <li><Link href="/shop?max=10" className="link">£10 and under</Link></li>
            </ul>
          </nav>
          {categories.length > 0 && <div>
            <p className="eyebrow mb-4">For</p>
            <ul className="type-small space-y-3">
              {categories.map((c) => (
                <li key={c}>
                  <Link href={`/shop?category=${encodeURIComponent(c)}`} className="link">{categoryLabel(c)}</Link>
                </li>
              ))}
            </ul>
          </div>}
          {pages.length > 0 && (
            <nav aria-label="Information">
              <p className="eyebrow mb-4">Information</p>
              <ul className="type-small space-y-3">
                {pages.map((p) => <li key={p.slug}><Link href={`/${p.slug}`} className="link">{p.title}</Link></li>)}
              </ul>
            </nav>
          )}
        </div>
      </footer>
      {whatsapp && (
        <a
          href={`https://wa.me/${whatsapp}`}
          target="_blank"
          rel="noreferrer"
          aria-label="Message us on WhatsApp"
          className="fixed right-4 bottom-4 z-30 grid size-13 place-items-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary-hover max-md:[body:has([data-sticky-buy])_&]:bottom-24 [body:has([data-compare-bar])_&]:bottom-44"
        >
          <MessageCircle className="size-5" />
        </a>
      )}
    </>
  );
}
