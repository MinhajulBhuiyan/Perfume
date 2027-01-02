// What the shop reads from Supabase, with the public key. Filters, prices and what is for sale are decided in the
// database (supabase/migrations/0008_client_wishes.sql). SKU, cost, supplier and stock limits cannot be read with this key.
// Everything here throws when the database cannot be reached.
import type { Invoice } from "./invoice.ts";
import type { Checkout, OrderInput, OrderStatus, Placed, SeenOrder } from "./orders.ts";
import type { Product } from "./products.ts";
import type { RichDoc } from "./rich.ts";
import { readSite, type PageRow, type PageSlug, type Site } from "./site.ts";
import { loginOver } from "./account-store.ts";
import { failed, fromRow, readRows, shopClient as db, userClient, type Row } from "./supabase.ts";

export type ShopFilters = {
  q?: string; // words from the name, brand, place, family, notes or description, in any order
  brand?: string;
  category?: string;
  // Several of one kind: any of them.
  families?: string[];
  types?: string[];
  notes?: string[];
  collections?: string[];
  countries?: string[];
  regions?: string[];
  concentrations?: string[];
  seasons?: string[];
  occasions?: string[];
  ml?: number[];
  max?: number | null; // pounds
  inStock?: boolean;
  sale?: boolean; // only what is on sale: needs 0017, before that it is left out. Ask shopSale first.
};
export type ShopQuery = ShopFilters & {
  hasFamily?: boolean;
  recommended?: boolean;
  slugs?: string[]; // these products, also when they are not for sale
  exclude?: string; // a slug to leave out
  like?: string; // only products with the same family or notes as this slug
  sort?: "newest" | "low" | "high" | "featured" | "best"; // newest: with words or "like", the best match comes first
  page?: number; // from 1
  perPage?: number; // at most 100
};

const filled = (list?: unknown[]) => (list?.length ? list : undefined);
const typed = (q = "") => q.slice(0, 80).toLowerCase().replace(/[\s,;]+/g, " ").trim();
const wordsOf = (q?: string) => typed(q).split(" ").filter(Boolean).slice(0, 8);
/** In the form that the database functions take. What is undefined is left out. */
const filter = (q: ShopQuery) => ({
  find: filled(wordsOf(q.q)),
  q: typed(q.q) || undefined,
  like: q.like || undefined,
  brand: q.brand || undefined,
  category: q.category || undefined,
  families: filled(q.families),
  types: filled(q.types),
  notes: filled(q.notes),
  collections: filled(q.collections),
  countries: filled(q.countries),
  regions: filled(q.regions),
  concentrations: filled(q.concentrations),
  seasons: filled(q.seasons),
  occasions: filled(q.occasions),
  ml: filled(q.ml),
  max: q.max || undefined,
  stock: q.inStock || undefined,
  sale: q.sale || undefined,
  has_family: q.hasFamily || undefined,
  recommended: q.recommended || undefined,
  slugs: q.slugs,
  exclude: q.exclude,
});

// What a card needs, and the columns to sort by: Supabase sorts only by what is read.
const CARD =
  "id, slug, name, tagline, description, top_notes, heart_notes, base_notes, how_to_wear, image, notes_image, photos, visible, best_seller, added_order, new_arrival, popular, brand, family, second_family, categories, sizes, featured, from_price, rank";

export async function shopFind(query: ShopQuery): Promise<{ products: Product[]; total: number }> {
  const perPage = Math.min(100, Math.max(1, query.perPage ?? 24));
  const page = Math.max(1, Math.floor(query.page ?? 1));
  let request = db().rpc("shop_list", { f: filter(query) }, { count: "exact" }).select(CARD);
  if (!query.sort || query.sort === "newest") request = request.order("rank");
  if (query.sort === "low" || query.sort === "high") request = request.order("from_price", { ascending: query.sort === "low" });
  if (query.sort === "featured") request = request.order("featured", { ascending: false });
  if (query.sort === "best") request = request.order("best_seller", { ascending: false });
  const { data, count, error, status } = await request.order("added_order", { ascending: false }).order("id").range((page - 1) * perPage, page * perPage - 1);
  // A page past the end is simply empty.
  if (error && status !== 416) throw failed(error);
  const { products, problems } = readRows(data, 0);
  for (const problem of problems) console.warn(`Skipped. ${problem}`);
  return { products, total: count ?? 0 };
}

/** What the comparison shows besides what a card has. Empty when it is not filled in. */
export type Compared = { product: Product; origin: string; concentration: string; longevity: string; sillage: string; projection: string; seasons: string[]; occasions: string[] };

/** These products side by side. One that is hidden or deleted is left out. */
export async function shopCompare(slugs: string[]): Promise<Compared[]> {
  const { data, error } = await db().from("shop_products").select(`${CARD.replace(", rank", "")}, origin, concentration, longevity, sillage, projection, seasons, occasions`).in("slug", slugs);
  if (error) throw failed(error);
  return (data as unknown as (Row & Omit<Compared, "product">)[]).flatMap((row) => {
    const { products: [product], problems } = readRows([row], 0);
    if (!product) console.warn(`Skipped. ${problems[0]}`);
    const { origin, concentration, longevity, sillage, projection, seasons, occasions } = row;
    return product ? [{ product, origin, concentration, longevity, sillage, projection, seasons, occasions }] : [];
  });
}

/** One product in the short list of everything that is for sale. */
export type Entry = {
  id: string;
  slug: string;
  brand: string;
  categories: string[];
  family: string;
  families: string[];
  from_price: number;
  featured: boolean;
  best_seller: boolean;
  new_arrival: boolean;
  recommended: boolean;
  canonical_url: string;
  type: string;
};

/** Everything that is for sale, newest first: one question instead of one for each brand, category and family. */
export async function shopIndex(): Promise<Entry[]> {
  const STEP = 1000; // Supabase gives no more rows at once
  const all: Entry[] = [];
  for (let from = 0; ; from += STEP) {
    const { data, error } = await db().from("shop_products").select("id, slug, brand, categories, family, families, from_price, featured, best_seller, new_arrival, recommended, canonical_url, type").eq("listed", true)
      .order("added_order", { ascending: false }).order("id").range(from, from + STEP - 1);
    if (error) throw failed(error);
    all.push(...(data as Entry[]));
    if (data.length < STEP) return all;
  }
}

export type Choice = { name: string; count: number };
export type Facets = {
  brands: Choice[];
  categories: Choice[];
  families: Choice[];
  types: Choice[];
  notes: Choice[]; // the most used first
  collections: (Choice & { description: string; image: string })[];
  countries: Choice[];
  regions: Choice[];
  concentrations: Choice[];
  seasons: Choice[];
  occasions: Choice[];
  ml: Choice[];
  max: Choice[];
  stock: number; // how many are in stock
};

/** The choices that each filter still has with the other filters on. */
export async function shopFacets(query: ShopFilters): Promise<Facets> {
  const { data, error } = await db().rpc("shop_facets", { f: filter(query) });
  if (error) throw failed(error);
  return data as Facets;
}

/** What only the product's own page shows. Empty when it is not filled in. */
export type Details = Record<
  | "brand_slug" | "type" | "concentration" | "longevity" | "origin" | "made_in" | "video_url" | "heritage" | "cultural_background" | "style"
  | "origin_story" | "regional_characteristics" | "scent_profile" | "character" | "dominant_scent" | "intensity" | "warm_fresh" | "sweet_dry"
  | "light_heavy" | "day_night" | "strength" | "sillage" | "projection" | "alcohol_content" | "natural_synthetic" | "ingredients" | "packaging"
  | "story" | "inspiration" | "scent_journey" | "why_special" | "pairings" | "seo_title" | "meta_description" | "keywords" | "social_image" | "canonical_url",
  string
> & {
  rich: Record<string, RichDoc>; // the formatted version of the texts that have one
  alcohol_free: boolean | null;
  highlights: string[];
  seasons: string[];
  occasions: string[];
  collections: string[];
  story_images: string[];
  sizes: { ml: number; units: number; weight: number | null }[];
};

export async function shopProduct(slug: string): Promise<{ product: Product; details: Details } | undefined> {
  const { data, error } = await db().from("shop_products").select("*").eq("slug", slug).maybeSingle();
  if (error) throw failed(error);
  if (!data) return;
  const parsed = fromRow(data as Row, 0);
  if (!parsed.ok) {
    console.warn(`Skipped. Product "${data.id}": ${Object.values(parsed.errors).join(" ")}`);
    return;
  }
  return { product: parsed.product, details: data as Details };
}

export type ShopBrand = { name: string; slug: string; logo: string; description: string; history: string; founded_year: number | null; website: string; type: string; country: string; city: string; total: number; cover_image: string; heritage: string; rich: Record<string, RichDoc>; featured: boolean; region: string; seo_title?: string; meta_description?: string }; // the last two are not there before 0013

/** The brands with something for sale, featured ones first. */
export async function shopBrands(): Promise<ShopBrand[]> {
  const { data, error } = await db().from("shop_brands").select("*").order("featured", { ascending: false }).order("name");
  if (error) throw failed(error);
  return data as ShopBrand[];
}

/** Categories with something for sale, and the families that are words in the home page's oval section. */
export async function shopLists(): Promise<{ categories: string[]; orvel: string[] }> {
  const [categories, families] = await Promise.all([
    db().from("shop_categories").select("name").order("position").order("name"),
    db().from("families").select("name").not("orvel_position", "is", null).order("orvel_position"),
  ]);
  const error = categories.error ?? families.error;
  if (error) throw failed(error);
  return { categories: categories.data!.map((r) => r.name as string), orvel: families.data!.map((r) => r.name as string) };
}

export type Suggestion = { kind: "brand" | "family" | "note" | "country" | "region"; name: string; slug: string; count: number };

/** Brands, families, notes and places that start with what is typed. */
export async function shopSuggest(q: string): Promise<Suggestion[]> {
  const text = typed(q);
  if (text.length < 2) return [];
  const { data, error } = await db().rpc("shop_suggest", { q: text });
  if (error) throw failed(error);
  return data as Suggestion[];
}

/** For a search without results: the same search with the words the shop does have, when they are spelled almost alike. */
export async function shopClose(q: string): Promise<Choice[]> {
  const words = wordsOf(q);
  const { data, error } = await db().rpc("shop_close", { words });
  if (error) throw failed(error);
  const near = data as { word: string; found: string; score: number }[];
  const best = (w: string) => near.find((n) => n.word === w)?.found;
  const tries = words.length === 1 ? near.map((n) => n.found) : [words.map((w) => best(w) ?? w).join(" "), ...words.map((w) => best(w) ?? w)];
  const found = await Promise.all(
    [...new Set(tries)].filter((t) => t !== words.join(" ")).slice(0, 4).map(async (name) => ({ name, count: (await shopFind({ q: name, perPage: 1 })).total })),
  );
  return found.filter((f) => f.count).slice(0, 3);
}

export type Place = { name: string; image: string; description: string; culture: string };

/** What the panel says about a region or country. */
export async function shopPlace(list: "regions" | "countries", name: string): Promise<Place | undefined> {
  const { data, error } = await db().from(list).select("name, image, description, cultural_description").eq("name", name).maybeSingle();
  if (error) throw failed(error);
  return data ? { name: data.name, image: data.image, description: data.description, culture: data.cultural_description } : undefined;
}

/** The owner's own texts and pictures, the published pages and the banner of today. */
export async function shopSite(): Promise<Site> {
  const { data, error } = await db().rpc("shop_site");
  if (error?.code === "PGRST202") return readSite({}); // 0014 did not run: the shop as it is in the code
  if (error) throw failed(error);
  return readSite(data);
}

/** The ids of the products on sale, or of those that sold most. None before 0017. */
async function ids(name: "shop_sale" | "shop_best"): Promise<string[]> {
  const { data, error } = await db().rpc(name);
  if (error?.code === "PGRST202") return [];
  if (error) throw failed(error);
  return data as string[];
}
export const shopSale = () => ids("shop_sale");
export const shopBest = () => ids("shop_best");

/** One information page. Undefined while it is a draft: the database does not give it. */
export async function shopPage(slug: PageSlug): Promise<Pick<PageRow, "title" | "body" | "rich" | "meta_description"> | undefined> {
  const { data, error } = await db().from("pages").select("title, body, rich, meta_description").eq("slug", slug).eq("published", true).maybeSingle();
  if (error?.code === "PGRST205" || error?.code === "42P01") return;
  if (error) throw failed(error);
  return data ?? undefined;
}

/** Is checkout open, and how can an order be delivered? */
export async function shopCheckout(): Promise<Checkout> {
  const { data, error } = await db().rpc("shop_checkout");
  if (error?.code === "PGRST202") return { open: false }; // the database has no orders yet: 0010 did not run
  if (error) throw failed(error);
  return data as Checkout;
}

/** Places an order, with the login of the customer if there is one. The database looks up every price and the stock. The same attempt sent twice is one order. */
export async function shopPlaceOrder(order: OrderInput & { visitor: string }, login?: string): Promise<Placed> {
  let { data, error } = await (login ? userClient(login) : db()).rpc("place_order", { o: order });
  if (login && loginOver(error)) ({ data, error } = await db().rpc("place_order", { o: order })); // as a guest
  if (error) throw failed(error);
  return data as Placed;
}

/** Keeps which payment page belongs to an order, or only gives it. Empty: there is none. */
export async function shopPayPage(key: string, page = ""): Promise<string> {
  const { data, error } = await db().rpc("payment_page", { the_key: key, page });
  if (error) throw failed(error);
  return data ?? "";
}

/** The customer does not pay: the bottles are free again. Gives what the order is now. */
export async function shopGiveUp(key: string): Promise<OrderStatus | null> {
  const { data, error } = await db().rpc("give_up_order", { the_key: key });
  if (error) throw failed(error);
  return data;
}

/** The invoice of a paid order, for who has its link. */
export async function shopInvoice(key: string): Promise<Invoice | null> {
  const { data, error } = await db().rpc("invoice_seen", { the_key: key });
  if (error) throw failed(error);
  return data;
}

/** One order, for who has its link. */
export async function shopOrder(key: string): Promise<SeenOrder | null> {
  const { data, error } = await db().rpc("order_seen", { the_key: key });
  if (error) throw failed(error);
  return data as SeenOrder | null;
}
