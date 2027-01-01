import type { Metadata, Viewport } from "next";
import { Cormorant_Upright, Hanken_Grotesk } from "next/font/google";
import { brand } from "@/config/brand";
import { Providers } from "@/components/layout/providers";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { CartDrawer } from "@/components/layout/cart-drawer";
import { getCatalog } from "@/lib/catalog";
import "./globals.css";

const cormorant = Cormorant_Upright({ variable: "--font-cormorant", subsets: ["latin"], weight: ["500", "600"] });
const hanken = Hanken_Grotesk({ variable: "--font-hanken", subsets: ["latin"] });

export const viewport: Viewport = { colorScheme: "light" };

export const metadata: Metadata = {
  title: { default: `${brand.name} | ${brand.tagline}`, template: `%s | ${brand.name}` },
  description: brand.description,
  openGraph: { siteName: brand.name, type: "website", locale: "en_GB", description: brand.description, images: [{ url: "/images/social.jpg", width: 1200, height: 630, alt: "A perfume bottle resting among pale stones" }] },
  // Design prototype with invented products: keep it out of search engines.
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { products, live } = await getCatalog();

  return (
    <html lang="en-GB" className={`${cormorant.variable} ${hanken.variable}`}>
      <body className="flex min-h-dvh flex-col overflow-x-clip">
        <Providers products={products} live={live}>
          <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-full focus:bg-blush focus:px-5 focus:py-3">
            Skip to content
          </a>
          <Header />
          <main id="main" className="flex-1">{children}</main>
          <Footer />
          <CartDrawer />
        </Providers>
      </body>
    </html>
  );
}
