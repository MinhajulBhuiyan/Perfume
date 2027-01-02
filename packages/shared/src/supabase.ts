// Storage in Supabase. Server only: the operator panel uses the secret key.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Catalog } from "./catalog.ts";
import type { Product } from "./products.ts";
import { parseProduct } from "./validate.ts";

const BUCKET = "product-photos";

export type Row = Record<string, unknown> & { id: string };

function client(keyName: "SUPABASE_PUBLISHABLE_KEY" | "SUPABASE_SECRET_KEY", timeout: number) {
  let made: SupabaseClient | undefined;
  return () => {
    const url = process.env.SUPABASE_URL;
    const key = process.env[keyName];
    if (!url || !key) throw new Error(`SUPABASE_URL or ${keyName} is missing from .env.local`);
    return (made ??= connect(url, key, timeout));
  };
}

const connect = (url: string, key: string, timeout: number, headers?: Record<string, string>) =>
  createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    // The client's own time limit: after it, a question is not asked again. A database that is slow would only get slower.
    db: { timeout },
    global: { headers, fetch: (input, init) => fetch(input, { ...init, cache: "no-store", signal: init?.signal ?? AbortSignal.timeout(timeout) }) },
  });

/** The public key with the login of one customer. Made for one request and never kept. */
export function userClient(token: string) {
  const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key } = process.env;
  if (!url || !key) throw new Error("SUPABASE_URL or SUPABASE_PUBLISHABLE_KEY is missing from .env.local");
  return connect(url, key, 8000, { Authorization: `Bearer ${token}` });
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

export const fromRow = (r: Row, fewestSizes?: number) =>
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
    newArrival: r.new_arrival,
  }, fewestSizes);

/** The products in these rows, and what is wrong with the rows that are not valid. */
export function readRows(rows: unknown, fewestSizes?: number) {
  const products: Product[] = [];
  const problems: string[] = [];
  for (const row of (rows ?? []) as Row[]) {
    const parsed = fromRow(row, fewestSizes);
    if (parsed.ok) products.push(parsed.product);
    else problems.push(`Product "${row.id}": ${Object.values(parsed.errors).join(" ")}`);
  }
  return { products, problems };
}

/** A search pattern. % and _ are wildcards in one, so they are taken as ordinary letters. */
export const likeText = (q: string) => `%${q.trim().slice(0, 80).replace(/[\\%_]/g, "\\$&")}%`;

export const failed = (error: { code?: string; message: string }) => {
  if (error.code === "23505") return new Error("A product with this name already exists.");
  return Object.assign(new Error(error.message), { code: error.code });
};

const gone = () => new Error("This product is no longer in the database.");

export const adminClient = client("SUPABASE_SECRET_KEY", 10000);
export const shopClient = client("SUPABASE_PUBLISHABLE_KEY", 8000);

/** For the operator panel: every product, with the secret key. The shop reads through ./shop-store.ts. */
export function supabaseCatalog(): Catalog {
  const db = adminClient;

  return {
    find: async (query) => {
      const perPage = Math.min(100, Math.max(1, query.perPage ?? 24));
      const page = Math.max(1, Math.floor(query.page ?? 1));
      let request = db().from("product_list").select("*", { count: "exact" });
      if (query.q?.trim()) request = request.ilike("search", likeText(query.q));
      if (query.brand) request = request.eq("brand", query.brand);
      if (query.family) request = request.contains("families", [query.family]);
      const { data, count, error, status } = await request.order("added_order").order("id").range((page - 1) * perPage, page * perPage - 1);
      // A page past the end is simply empty.
      if (error && status !== 416) throw failed(error);
      return { ...readRows(data), total: count ?? 0 };
    },
    lists: async () => {
      const [brands, families] = await Promise.all([db().from("brands").select("name, active").order("name"), db().from("families").select("name").order("position")]);
      const error = brands.error ?? families.error;
      if (error) throw failed(error);
      return { brands: brands.data!.map((r) => r.name as string), families: families.data!.map((r) => r.name as string), inactive: brands.data!.filter((r) => !r.active).map((r) => r.name as string) };
    },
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

/** A one-time address the browser can upload one photo to, and the link it will then have. */
export async function createPhotoUpload(extension: "webp" | "jpg" | "png") {
  const path = `${crypto.randomUUID()}.${extension}`;
  const bucket = adminClient().storage.from(BUCKET);
  const { data, error } = await bucket.createSignedUploadUrl(path);
  if (error) throw new Error(error.message);
  return { uploadUrl: data.signedUrl, publicUrl: bucket.getPublicUrl(path).data.publicUrl };
}
