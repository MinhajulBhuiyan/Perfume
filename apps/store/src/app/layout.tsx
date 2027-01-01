import type { Metadata, Viewport } from "next";
import { Cormorant_Upright, Hanken_Grotesk } from "next/font/google";
import { brand } from "@/config/brand";
import { Providers } from "@/components/layout/providers";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { CartDrawer } from "@/components/layout/cart-drawer";
import { TryAgain } from "@/components/layout/try-again";
import { findProducts, getBrands, getLists } from "@/lib/catalog";
import { connection } from "next/server";
import "./globals.css";

const cormorant = Cormorant_Upright({ variable: "--font-cormorant", subsets: ["latin"], weight: ["500", "600"] });
const hanken = Hanken_Grotesk({ variable: "--font-hanken", subsets: ["latin"] });

export const viewport: Viewport = { colorScheme: "light" };

export const metadata: Metadata = {
  title: { default: `${brand.name} | ${brand.tagline}`, template: `%s | ${brand.name}` },
  description: brand.description,
  openGraph: { siteName: brand.name, type: "website", locale: "en_GB", description: brand.description, images: [{ url: "/images/social.jpg", width: 1200, height: 630, alt: "A perfume bottle resting among pale stones" }] },
  // Not launched yet: keep it out of search engines.
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  await connection();
  const shop = await Promise.all([getLists(), findProducts({ perPage: 1 }), getBrands()]).catch((error) => {
    console.error("Could not read the database:", error instanceof Error ? error.message : "unknown error");
    return null;
  });
  const categories = shop?.[0].categories ?? [];
  const brands = shop?.[2].length ?? 0;

  return (
    <html lang="en-GB" className={`${cormorant.variable} ${hanken.variable}`}>
      <body className="flex min-h-dvh flex-col overflow-x-clip">
        <Providers brands={brands} categories={categories} total={shop?.[1].total ?? 0}>
          <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-full focus:bg-blush focus:px-5 focus:py-3">
            Skip to content
          </a>
          <Header />
          <main id="main" className="flex-1">{shop ? children : <TryAgain />}</main>
          <Footer brands={brands} categories={categories} />
          <CartDrawer />
        </Providers>
      </body>
    </html>
  );
}
