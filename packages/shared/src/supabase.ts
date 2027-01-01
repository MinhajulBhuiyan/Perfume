// Storage in Supabase. Server only: the operator panel uses the secret key.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Catalog } from "./catalog.ts";
import type { Product } from "./products.ts";
import { parseProduct } from "./validate.ts";

const BUCKET = "product-photos";

type Row = Record<string, unknown> & { id: string };

function client(keyName: "SUPABASE_PUBLISHABLE_KEY" | "SUPABASE_SECRET_KEY", timeout: number) {
  let made: SupabaseClient | undefined;
  return () => {
    const url = process.env.SUPABASE_URL;
    const key = process.env[keyName];
    if (!url || !key) throw new Error(`SUPABASE_URL or ${keyName} is missing from .env.local`);
    return (made ??= createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store", signal: AbortSignal.timeout(timeout) }) },
    }));
  };
}

export const toRow = ({ line, notes, howToWear, notesImage, bestSeller, addedOrder, secondFamily: _, ...p }: Product) => ({
  ...p,
  tagline: line,
  top_notes: notes.top,
  heart_notes: notes.heart,
  base_notes: notes.base,
  how_to_wear: howToWear,
  notes_image: notesImage,
  best_seller: bestSeller,
  added_order: addedOrder,
});

const fromRow = (r: Row) =>
  parseProduct({
    ...r,
    line: r.tagline,
    top: r.top_notes,
    heart: r.heart_notes,
    base: r.base_notes,
    howToWear: r.how_to_wear,
    notesImage: r.notes_image,
    bestSeller: r.best_seller,
    secondFamily: r.second_family,
    addedOrder: r.added_order,
  });

/** A search pattern. % and _ are wildcards in one, so they are taken as ordinary letters. */
export const likeText = (q: string) => `%${q.trim().slice(0, 80).replace(/[\\%_]/g, "\\$&")}%`;

/** Check a product once more before it is written. */
const checked = (p: Product) => {
  const parsed = parseProduct({ ...p, ...p.notes });
  if (!parsed.ok) throw new Error(`Invalid product: ${Object.values(parsed.errors).join(" ")}`);
  return parsed.product;
};

const failed = (error: { code?: string; message: string }) => {
  if (error.code === "23505") return new Error("A product with this name already exists.");
  return new Error(error.message);
};

const gone = () => new Error("This product is no longer in the database.");

export function supabaseCatalog({ write = false, timeout = 10000 } = {}): Catalog {
  const db = client(write ? "SUPABASE_SECRET_KEY" : "SUPABASE_PUBLISHABLE_KEY", timeout);

  const save = async (input: Product, isNew: boolean) => {
    const { error } = await db().rpc("save_product", { product: toRow(checked(input)), is_new: isNew });
    if (error) throw failed(error);
  };

  return {
    find: async (query) => {
      const perPage = Math.min(100, Math.max(1, query.perPage ?? 24));
      const page = Math.max(1, Math.floor(query.page ?? 1));
      let request = db().from("product_list").select("*", { count: "exact" });
      if (query.q?.trim()) request = request.ilike("search", likeText(query.q));
      if (query.brand) request = request.eq("brand", query.brand);
      if (query.category) request = request.contains("categories", [query.category]);
      if (query.families?.length) request = request.overlaps("families", query.families);
      if (query.maxPrice) request = request.lte("from_price", query.maxPrice);
      if (query.hasFamily) request = request.neq("family", "");
      if (query.ids) request = request.in("id", query.ids);
      if (query.slugs) request = request.in("slug", query.slugs);
      if (query.exclude) request = request.neq("slug", query.exclude);
      if (query.sort === "newest") request = request.order("added_order", { ascending: false });
      else if (query.sort === "low" || query.sort === "high") request = request.order("from_price", { ascending: query.sort === "low" });
      else if (query.sort === "featured") request = request.order("best_seller", { ascending: false }).order("added_order");
      else request = request.order("added_order");
      const { data, count, error, status } = await request.order("id").range((page - 1) * perPage, page * perPage - 1);
      // A page past the end is simply empty.
      if (error && status !== 416) throw failed(error);
      const products: Product[] = [];
      const problems: string[] = [];
      for (const row of (data ?? []) as Row[]) {
        const parsed = fromRow(row);
        if (parsed.ok) products.push(parsed.product);
        else problems.push(`Product "${row.id}": ${Object.values(parsed.errors).join(" ")}`);
      }
      return { products, total: count ?? 0, problems };
    },
    lists: async () => {
      const [brands, categories, families] = await Promise.all([
        db().from(write ? "brands" : "brand_list").select("name").order("name"),
        db().from(write ? "categories" : "category_list").select("name").order("position").order("name"),
        db().from("families").select("name, orvel_position").eq("active", true).order("position"),
      ]);
      const error = brands.error ?? categories.error ?? families.error;
      if (error) throw failed(error);
      const names = (rows: unknown) => (rows as { name: string }[]).map((r) => r.name);
      const orvel = (families.data as { name: string; orvel_position: number | null }[]).filter((f) => f.orvel_position !== null);
      return {
        brands: names(brands.data),
        categories: names(categories.data),
        families: names(families.data),
        orvel: names(orvel.sort((a, b) => a.orvel_position! - b.orvel_position!)),
      };
    },
    create: (product) => save(product, true),
    update: (product) => save(product, false),
    setVisible: async (id, visible) => {
      const { data, error } = await db().from("products").update({ visible }).eq("id", id).select("id");
      if (error) throw failed(error);
      if (!data.length) throw gone();
    },
    remove: async (id) => {
      const { data, error } = await db().from("products").delete().eq("id", id).select("id"); // sizes go with it
      if (error) throw failed(error);
      if (!data.length) throw gone();
    },
  };
}

export const adminClient = client("SUPABASE_SECRET_KEY", 10000);

/** A one-time address the browser can upload one photo to, and the link it will then have. */
export async function createPhotoUpload(extension: "webp" | "jpg" | "png") {
  const path = `${crypto.randomUUID()}.${extension}`;
  const bucket = adminClient().storage.from(BUCKET);
  const { data, error } = await bucket.createSignedUploadUrl(path);
  if (error) throw new Error(error.message);
  return { uploadUrl: data.signedUrl, publicUrl: bucket.getPublicUrl(path).data.publicUrl };
}
