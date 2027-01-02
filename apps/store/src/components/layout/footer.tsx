import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { waNumber, type PageSlug, type Site } from "@perfume/shared/site";
import { contactRows, socialLinks } from "@/components/contact-details";
import { brand } from "@/config/brand";

const LEFT: PageSlug[] = ["about", "contact", "faq"];

/** selling: checkout is open. Only then does it say how customers can pay. */
export function Footer({ selling, site }: { selling: boolean; site: Site & { name: string } }) {
  const { business, pages } = site;
  const contact = contactRows(business);
  const social = socialLinks(business);
  const whatsapp = waNumber(business.whatsapp ?? "") || brand.whatsapp;
  const column = (label: string, links: { href: string; title: string }[]) =>
    links.length > 0 && (
      <nav aria-label={label}>
        <ul className="space-y-2.5">
          {links.map((l) => <li key={l.href}><Link href={l.href} className="link">{l.title}</Link></li>)}
        </ul>
      </nav>
    );
  const info = (left: boolean) => pages.filter((p) => LEFT.includes(p.slug) === left).map((p) => ({ href: `/${p.slug}`, title: p.title }));
  return (
    <>
      <footer className="type-small bg-foreground py-12 text-background max-md:[body:has([data-sticky-buy])_&]:pb-36">
        <div className="shell flex flex-wrap justify-between gap-x-12 gap-y-10 max-md:flex-col">
          <div className="max-w-sm">
            <p className="font-display text-[2rem] leading-none font-semibold">{site.name}</p>
            {contact.length > 0 && <ul aria-label="Contact" className="mt-6 space-y-2">{contact.map(({ label, value }) => <li key={label}><span className="sr-only">{label}: </span>{value}</li>)}</ul>}
            {social.length > 0 && <ul aria-label="Social media" className="mt-6 flex flex-wrap gap-x-5 gap-y-2">{social.map((link) => <li key={link.key}>{link}</li>)}</ul>}
          </div>
          {column("More of the shop", [{ href: "/shop", title: "All perfumes" }, { href: "/brands", title: "Brands" }])}
          {column("About us", info(true))}
          {column("Help", info(false))}
          <p>{selling ? <>Visa · Mastercard · Amex<br />Apple Pay · Google Pay</> : "Online checkout is not open yet."}</p>
        </div>
      </footer>
      {whatsapp && (
        <a
          href={`https://wa.me/${whatsapp}`}
          target="_blank"
          rel="noreferrer"
          aria-label="Message us on WhatsApp"
          className="fixed right-4 bottom-4 z-30 grid size-12 place-items-center border border-background bg-primary text-primary-foreground hover:bg-primary-hover max-md:[body:has([data-sticky-buy])_&]:bottom-24 [body:has([data-compare-bar])_&]:bottom-44"
        >
          <MessageCircle className="size-5" />
        </a>
      )}
    </>
  );
}
