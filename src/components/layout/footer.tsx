import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { brand } from "@/config/brand";
import { families } from "@/data/products";

export function Footer() {
  return (
    <>
      <footer className="border-t pt-16 pb-28">
        <div className="shell grid gap-10 md:grid-cols-[2fr_1fr_1fr]">
          <div>
            <p className="font-display text-2xl">{brand.tagline}.</p>
            <p className="mt-3 max-w-sm text-sm text-muted-foreground">
              Design prototype. The brand, products and prices are placeholders, and nothing is for sale.
            </p>
          </div>
          <nav aria-label="Shop by family">
            <p className="eyebrow mb-4">Shop</p>
            <ul className="space-y-2 text-sm">
              {families.map((f) => (
                <li key={f.name}>
                  <Link href={`/shop?family=${f.name}`} className="hover:text-highlight">{f.name}</Link>
                </li>
              ))}
            </ul>
          </nav>
          <div>
            <p className="eyebrow mb-4">Next stage</p>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>Wholesale ordering</li>
              <li>Checkout</li>
              <li>About and contact</li>
            </ul>
          </div>
        </div>
        <p aria-hidden className="headline mt-14 text-center text-[13vw] leading-none whitespace-nowrap text-foreground/10 uppercase">
          {brand.name}
        </p>
      </footer>
      <a
        href={`https://wa.me/${brand.whatsapp}`}
        target="_blank"
        rel="noreferrer"
        aria-label="Message us on WhatsApp (placeholder number)"
        className="fixed right-4 bottom-4 z-30 grid size-13 place-items-center rounded-full bg-foreground text-background shadow-xl transition-transform hover:scale-105 max-md:[body:has([data-sticky-buy])_&]:bottom-24"
      >
        <MessageCircle className="size-5" />
      </a>
    </>
  );
}
