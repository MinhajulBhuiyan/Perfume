import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Inter } from "next/font/google";
import { brand } from "@/config/brand";
import { Providers } from "@/components/layout/providers";
import { MenuBar, OfferBar, TrustStrip } from "@/components/layout/bars";
import { Header } from "@/components/layout/header";
import { Popup } from "@/components/layout/popup";
import { Footer } from "@/components/layout/footer";
import { CompareBar } from "@/components/compare/compare-bar";
import { CartDrawer } from "@/components/layout/cart-drawer";
import { getBrands, getCheckout, getLists, getExtras, getSite } from "@/lib/catalog";
import { extra } from "@/lib/parts";
import { HIDDEN, onGoogle, pageMeta } from "@/lib/seo";
import { connection } from "next/server";
import "./globals.css";

const cormorant = Cormorant_Garamond({ variable: "--font-cormorant", subsets: ["latin"], weight: "600" });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const viewport: Viewport = { colorScheme: "light" };

export async function generateMetadata(): Promise<Metadata> {
  const { name, tagline } = await getSite();
  const { description, openGraph } = await pageMeta({ description: brand.description, path: "/" });
  return {
    metadataBase: new URL(brand.address),
    title: { default: `${name} | ${tagline}`, template: `%s | ${name}` },
    description,
    openGraph: { ...openGraph, title: undefined, url: undefined }, // each page has its own
    // The switch in the panel. A page that must never be shown says so itself.
    robots: (await onGoogle()) ? undefined : HIDDEN,
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  await connection();
  // The page itself says so when what it is about cannot be read.
  const [lists, more, list, checkout, site] = await Promise.all([
    extra("every page, categories in the menu", getLists()),
    extra("every page, number of perfumes, gift sets and sale", getExtras()),
    extra("every page, number of brands", getBrands()),
    extra("every page, is checkout open", getCheckout()),
    getSite(),
  ]);
  const categories = lists?.categories ?? [];
  const extras = { gifts: more?.gifts ?? false, onSale: more?.onSale ?? false };
  const brands = list?.length ?? 0;
  const selling = checkout?.open ?? false;
  const limits = checkout?.max_ml && checkout.max_bottles ? { ml: checkout.max_ml, bottles: checkout.max_bottles } : undefined;

  return (
    <html lang="en-GB" className={`${cormorant.variable} ${inter.variable}`}>
      <body className="flex min-h-dvh flex-col overflow-x-clip">
        <Providers name={site.name} brands={brands} categories={categories} total={more?.total ?? 0} {...extras} selling={selling} limits={limits} accounts={checkout?.accounts ?? false}>
          <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:bg-soft focus:px-5 focus:py-3">
            Skip to content
          </a>
          <OfferBar offer={site.offer} />
          <Header />
          <MenuBar categories={categories} extras={extras} />
          <TrustStrip texts={site.trust} />
          <main id="main" className="flex-1">{children}</main>
          <Footer selling={selling} site={site} />
          <CompareBar />
          <CartDrawer />
          {site.popup && <Popup popup={site.popup} />}
        </Providers>
      </body>
    </html>
  );
}
