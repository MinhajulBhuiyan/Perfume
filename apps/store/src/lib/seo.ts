import "server-only";
import type { Metadata } from "next";
import type { Details, ShopBrand } from "@perfume/shared/server";
import { brand as shop } from "@/config/brand";
import { categoryLabel, GENDER, isRemote, mainSize, money, shortName, sizeLabel, type Product, type Size } from "@/data/products";
import { getCheckout, getIndex, getSite } from "./catalog";

// What search engines and shared links are told. Made from what the panel says; where that is empty, from the real data.

/** For a page that must not be in a search engine. The links on it may be followed. */
export const HIDDEN: Metadata["robots"] = { index: false, follow: true };

let last = false;
/** The switch in the panel. When it cannot be read, what it was before; at first: off. */
export async function onGoogle() {
  try {
    last = (await getCheckout()).google ?? false;
  } catch {
    // The layout writes it in the log.
  }
  return last;
}

/** Short enough for a search result, and not cut in a word. */
export function brief(text: string, most = 158) {
  const line = text.replace(/\s+/g, " ").trim();
  if (line.length <= most) return line;
  const part = line.slice(0, most - 1);
  const end = part.lastIndexOf(". ");
  return end > most / 2 ? part.slice(0, end + 1) : `${part.slice(0, part.lastIndexOf(" ")).replace(/[\s,;:–-]+$/, "")}…`;
}

type Page = { title?: string; whole?: boolean; description: string; path: string; picture?: { url: string; alt: string }; canonical?: string };

/** The title, description, main address and shared picture of a page. whole: the title without the name of the shop after it. */
export async function pageMeta({ title, whole, description, path, picture, canonical }: Page): Promise<Metadata> {
  const shop = await getSite();
  const full = !title ? `${shop.name} | ${shop.tagline}` : whole ? title : `${title} | ${shop.name}`;
  return {
    title: { absolute: full },
    description,
    alternates: { canonical: canonical || path },
    openGraph: {
      siteName: shop.name, type: "website", locale: "en_GB", title: full, description, url: canonical || path,
      images: [picture ?? { url: "/images/social.jpg", width: 1200, height: 630, alt: "A perfume bottle resting among pale stones" }],
    },
  };
}

const WORDS: Record<string, string> = { "For Him": "Men’s perfumes", "For Her": "Women’s perfumes" };
/** "Men's perfumes" */
export const categoryTitle = (category: string) => WORDS[category] ?? `${categoryLabel(category)} perfumes`;

const list = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

/** What a list of products says about itself: how many, which brands have the most, and from which price. */
export async function listDescription(what: string, { category, brand }: { category?: string; brand?: string } = {}) {
  const found = (await getIndex()).filter((e) => (!category || e.categories.includes(category)) && (!brand || e.brand === brand));
  const counts = new Map<string, number>();
  for (const e of found) if (e.brand) counts.set(e.brand, (counts.get(e.brand) ?? 0) + 1);
  const top = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3).map(([name]) => name);
  const from = found.length ? ` Prices from ${money(Math.min(...found.map((e) => e.from_price)))}.` : "";
  return `${found.length} ${what} at ${(await getSite()).name} in the UK${!brand && top.length > 1 ? `, from ${counts.size > top.length ? `${top.join(", ")} and more` : list(top)}` : ""}.${from}`;
}

const named = (word: string, notes: string[]) => (notes.length ? `${word}: ${notes.slice(0, 4).join(", ")}.` : "");

export async function productDescription(p: Product, d: Details) {
  if (d.meta_description) return d.meta_description;
  const by = p.brand && !p.name.toLowerCase().includes(p.brand.toLowerCase()) ? ` by ${p.brand}` : "";
  // Some descriptions, such as that of a box, do not say which product it is.
  if (p.description) return brief(p.description.toLowerCase().includes(shortName(p).toLowerCase()) ? p.description : `${p.name}${by}. ${p.description}`);
  const size = mainSize(p);
  const who = p.categories.filter((c) => GENDER.includes(c)).map((c) => (c === "Unisex" ? "men and women" : categoryLabel(c).toLowerCase()));
  return brief([
    `${p.name}${by}${who.length ? ` for ${list([...new Set(who)])}` : ""}.`,
    size && !size.discontinued && `${p.sizes.length > 1 ? "From " : ""}${money(size.price)} for ${sizeLabel(size)} at ${(await getSite()).name} in the UK.`,
    p.family && `Family: ${[p.family, p.secondFamily].filter(Boolean).join(", ")}.`,
    named("Top notes", p.notes.top), named("Heart notes", p.notes.heart), named("Base notes", p.notes.base),
  ].filter(Boolean).join(" "));
}

export async function brandDescription(b: ShopBrand) {
  return b.meta_description || (b.description && brief(b.description)) || listDescription(b.total === 1 ? `product by ${b.name}` : `products by ${b.name}`, { brand: b.name });
}

/** Only what is counted is said: without a stock number nobody knows if it is there. */
const availability = (s: Size) => (s.discontinued ? "Discontinued" : s.stock === null ? undefined : s.stock > 0 ? "InStock" : s.backorder ? "BackOrder" : "OutOfStock");

/** The product as search engines read it. Undefined when no size is for sale: without a price it says nothing to them. */
export function productData(p: Product, d: Details) {
  if (!p.sizes.length) return;
  const url = d.canonical_url || `${shop.address}/product/${p.slug}`;
  const pictures = [...new Set([p.image, ...p.photos])].filter(isRemote);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    url,
    description: p.description || undefined,
    image: pictures.length ? pictures : undefined,
    brand: p.brand ? { "@type": "Brand", name: p.brand } : undefined,
    offers: p.sizes.map((s) => {
      const state = availability(s);
      return { "@type": "Offer", name: sizeLabel(s), url, price: s.price, priceCurrency: "GBP", availability: state && `https://schema.org/${state}` };
    }),
  };
}
