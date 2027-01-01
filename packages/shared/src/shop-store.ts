// What the shop reads from Supabase, with the public key. Filters, prices and what is for sale are decided in the
// database (supabase/migrations/0006_shop.sql). SKU, cost, supplier and stock limits cannot be read with this key.
// Everything here throws when the database cannot be reached.
import type { Product } from "./products.ts";
import { failed, fromRow, likeText, readRows, shopClient as db, type Row } from "./supabase.ts";

export type ShopFilters = {
  q?: string; // words from the name, brand or notes, in any order
  brand?: string;
  category?: string;
  // Several of one kind: any of them.
  families?: string[];
  types?: string[];
  notes?: string[];
  collections?: string[];
  ml?: number[];
  max?: number | null; // pounds
  inStock?: boolean;
};
export type ShopQuery = ShopFilters & {
  hasFamily?: boolean;
  recommended?: boolean;
  slugs?: string[]; // these products, also when they are not for sale
  exclude?: string; // a slug to leave out
  sort?: "newest" | "low" | "high" | "featured" | "best";
  page?: number; // from 1
  perPage?: number; // at most 100
};

const filled = (list?: unknown[]) => (list?.length ? list : undefined);
/** In the form that the database functions take. What is undefined is left out. */
const filter = (q: ShopQuery) => ({
  words: filled(q.q?.trim().slice(0, 80).split(/\s+/).filter(Boolean).slice(0, 8).map(likeText)),
  brand: q.brand || undefined,
  category: q.category || undefined,
  families: filled(q.families),
  types: filled(q.types),
  notes: filled(q.notes),
  collections: filled(q.collections),
  ml: filled(q.ml),
  max: q.max || undefined,
  stock: q.inStock || undefined,
  has_family: q.hasFamily || undefined,
  recommended: q.recommended || undefined,
  slugs: q.slugs,
  exclude: q.exclude,
});

// What a card needs, and the columns to sort by: Supabase sorts only by what is read.
const CARD =
  "id, slug, name, tagline, description, top_notes, heart_notes, base_notes, how_to_wear, image, notes_image, photos, visible, best_seller, added_order, new_arrival, popular, brand, family, second_family, categories, sizes, featured, from_price";

export async function shopFind(query: ShopQuery): Promise<{ products: Product[]; total: number }> {
  const perPage = Math.min(100, Math.max(1, query.perPage ?? 24));
  const page = Math.max(1, Math.floor(query.page ?? 1));
  let request = db().rpc("shop_find", { f: filter(query) }, { count: "exact" }).select(CARD);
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

export type Choice = { name: string; count: number };
export type Facets = {
  brands: Choice[];
  categories: Choice[];
  families: Choice[];
  types: Choice[];
  notes: Choice[]; // the most used first
  collections: (Choice & { description: string; image: string })[];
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

export type ShopBrand = { name: string; slug: string; logo: string; description: string; history: string; founded_year: number | null; website: string; type: string; country: string; city: string; total: number };

/** The brands with something for sale. */
export async function shopBrands(): Promise<ShopBrand[]> {
  const { data, error } = await db().from("shop_brands").select("*").order("name");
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
