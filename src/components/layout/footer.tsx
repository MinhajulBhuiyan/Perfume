import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { brand } from "@/config/brand";
import { families } from "@/data/products";

export function Footer() {
  return (
    <>
      <footer className="border-t pt-16 pb-24 md:pt-24">
        <div className="shell grid gap-10 md:grid-cols-[2fr_1fr_1fr]">
          <div>
            <p className="type-h3">{brand.tagline}.</p>
            <p className="type-small mt-4 max-w-sm text-muted-foreground">
              Design prototype. The brand, products, prices and sample images are placeholders, and nothing is for sale.
            </p>
          </div>
          <nav aria-label="Shop by family">
            <p className="eyebrow mb-4">Shop</p>
            <ul className="type-small space-y-3">
              {families.map((f) => (
                <li key={f.name}>
                  <Link href={`/shop?family=${f.name}`} className="link">{f.name}</Link>
                </li>
              ))}
            </ul>
          </nav>
          <div>
            <p className="eyebrow mb-4">Next stage</p>
            <ul className="type-small space-y-3 text-muted-foreground">
              <li>Wholesale ordering</li>
              <li>Checkout</li>
              <li>About and contact</li>
            </ul>
          </div>
        </div>
      </footer>
      <a
        href={`https://wa.me/${brand.whatsapp}`}
        target="_blank"
        rel="noreferrer"
        aria-label="Message us on WhatsApp (placeholder number)"
        className="fixed right-4 bottom-4 z-30 grid size-13 place-items-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary-hover max-md:[body:has([data-sticky-buy])_&]:bottom-24"
      >
        <MessageCircle className="size-5" />
      </a>
    </>
  );
}
