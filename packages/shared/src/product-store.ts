// The panel's product form and inventory in Supabase. Server only, with the secret key.
import { check, ListError, withState } from "./list-store.ts";
import {
  changesOf, emptyProduct, emptySize, parseProductForm, PRIVATE_FIELDS, PRODUCT_FIELDS, readProduct, SIZE_FIELDS,
  type Errors, type Option, type Options, type ProductChanges, type ProductValues, type Source, type StockRow,
} from "./product-fields.ts";
import { categoryLabel, sizeLabel } from "./products.ts";
import { adminClient as db, likeText } from "./supabase.ts";

export async function getProductForm(id: string): Promise<ProductValues | undefined> {
  const { data, error } = await db().rpc("product_form", { product_id: id });
  check(error);
  return data ? readProduct(data as Record<string, unknown>) : undefined;
}

const byPosition: Source[] = ["product_types", "collections", "categories", "families", "concentrations", "longevities", "seasons", "occasions"];
const sources: Source[] = [...byPosition, "brands", "markets", "countries", "cities", "notes"];

/** Everything the form can offer, from the panel's lists. */
export async function getProductOptions(): Promise<Options> {
  const found = await Promise.all(
    sources.map(async (table): Promise<[Source, Option[]]> => {
      const places = ["brands", "countries", "cities"].includes(table);
      let request = db().from(table).select(`id, name${places ? ", active" : ""}${table === "cities" ? ", country_id" : ""}`);
      if (byPosition.includes(table)) request = request.order("position");
      const { data, error } = await request.order("name");
      check(error);
      const rows = (data ?? []) as unknown as { id: number; name: string; active?: boolean; country_id?: number }[];
      return [table, rows.map((r) => ({ id: String(r.id), name: withState(table === "categories" ? categoryLabel(r.name) : r.name, r.active), ...(r.country_id ? { country: String(r.country_id) } : {}) }))];
    }),
  );
  return Object.fromEntries(found) as Options;
}

const slugify = (name: string) =>
  name.normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50);

/** A free address for a new product. Old addresses of renamed products are taken too. */
async function freeSlug(name: string) {
  const base = slugify(name) || `perfume-${crypto.randomUUID().slice(0, 6)}`;
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    const [now, old] = await Promise.all([db().from("products").select("id").or(`id.eq.${slug},slug.eq.${slug}`), db().from("old_slugs").select("slug").eq("slug", slug)]);
    check(now.error ?? old.error);
    if (slug !== "new" && !now.data!.length && !old.data!.length) return slug;
  }
}

const pick = (row: Record<string, unknown>, keys: string[]) => Object.fromEntries(keys.map((k) => [k, row[k]]));
const isRich = new Set(PRODUCT_FIELDS.filter((f) => f.kind === "rich").map((f) => f.key));
const isMany = new Set(PRODUCT_FIELDS.filter((f) => f.kind === "many").map((f) => f.key));
const sizeKeys = new Set(SIZE_FIELDS.map((f) => f.key));
const privateKeys = new Set(PRIVATE_FIELDS.map((f) => f.key));

/** Adds a product (id null) or changes one. Writes only what was changed. Gives the errors, or nothing when it is saved. */
export async function saveProductForm(id: string | null, changes: ProductChanges): Promise<Errors | undefined> {
  const now = id ? await getProductForm(id) : undefined;
  if (id && !now) throw new ListError("This product is no longer in the database.");

  const before = now?.values ?? emptyProduct();
  const old = new Map(now?.sizes.map((s) => [s.id, s.values]));
  if (changes.sizes.some((s) => s.id && !old.has(s.id))) throw new ListError("One of the sizes was removed in the meantime. Reload the page and try again.");
  // The product as it will be: what is stored now, with the changes on top.
  const merged = { ...before, ...changes.values };
  const mergedSizes = changes.sizes.map((s) => ({ ...(s.id ? old.get(s.id)! : emptySize()), ...s.values }));
  const { errors, row, sizeRows } = parseProductForm(merged, mergedSizes);
  if (Object.keys(errors).length) return errors;

  const keys = id ? Object.keys(changesOf(merged, before)) : PRODUCT_FIELDS.map((f) => f.key);
  if (keys.some((k) => isRich.has(k))) keys.push("rich"); // the formatted versions are kept together
  const sizes = changes.sizes.map((s, i) => {
    const changed = s.id ? Object.keys(changesOf(mergedSizes[i], old.get(s.id)!)) : Object.keys(mergedSizes[i]);
    const fields = changed.filter((k) => sizeKeys.has(k));
    // ml and pack number belong together, so that two sizes can change places.
    const both = fields.includes("ml") || fields.includes("units") ? [...new Set([...fields, "ml", "units"])] : fields;
    const secret = changed.filter((k) => privateKeys.has(k) && (s.id || sizeRows[i][k]));
    return { id: s.id ? Number(s.id) : null, fields: pick(sizeRows[i], both), ...(secret.length ? { private: pick(sizeRows[i], secret) } : {}) };
  });
  const { error } = await db().rpc("save_product_form", {
    the_id: id ?? (await freeSlug(String(row.name))),
    is_new: !id,
    changes: {
      fields: pick(row, keys.filter((k) => !isMany.has(k))),
      ...pick(row, keys.filter((k) => isMany.has(k))),
      removed: changes.removed.filter((r) => old.has(r)).map(Number),
      sizes: sizes.filter((s) => !s.id || Object.keys(s.fields).length || "private" in s),
    },
  });
  if (error?.code === "23505") {
    if (error.message.includes("sizes_sku")) return { sizes: "Another product already uses one of these SKUs." };
    if (error.message.includes("sizes_pkey")) return { sizes: "Each size can be listed only once." };
    return { form: "A product with this name was added in the meantime. Save again." };
  }
  if (error?.code === "23503") return { form: "One of the choices is no longer in its list. Reload the page and choose again." };
  check(error);
}

type Row = Omit<StockRow, "id" | "productId"> & { id: number; product_id: string };

export async function findStock({ q = "", brand = "", level = "", page = 1, perPage = 50 }): Promise<{ rows: StockRow[]; total: number }> {
  let request = db().from("inventory").select("*", { count: "exact" });
  if (q.trim()) request = request.ilike("search", likeText(q));
  if (brand) request = request.eq("brand", brand);
  if (level === "low" || level === "out") request = request.eq("level", level);
  if (level === "both") request = request.in("level", ["low", "out"]);
  if (level === "none") request = request.is("stock", null).eq("discontinued", false);
  const { data, count, error, status } = await request.order("name").order("ml").order("units").order("id").range((page - 1) * perPage, page * perPage - 1);
  if (status !== 416) check(error); // a page past the end is simply empty
  return { rows: ((data ?? []) as Row[]).map(({ product_id, ...r }) => ({ ...r, id: String(r.id), productId: product_id })), total: count ?? 0 };
}

/** The low sizes of these products, such as "100 ml (3)". */
export async function lowSizes(productIds: string[]): Promise<Record<string, string[]>> {
  const { data, error } = await db().from("inventory").select("product_id, ml, units, stock").in("product_id", productIds).in("level", ["low", "out"]).order("ml");
  check(error);
  const low: Record<string, string[]> = {};
  for (const s of data ?? []) (low[s.product_id] ??= []).push(`${sizeLabel(s)} (${s.stock})`);
  return low;
}

/** Changes one stock number, but only if it is still what the person saw. */
export async function setStock(id: string, seen: number | null, stock: number | null) {
  const request = db().from("sizes").update({ stock }).eq("id", id);
  const { data, error } = await (seen === null ? request.is("stock", null) : request.eq("stock", seen)).select("id");
  check(error);
  if (!data?.length) throw new ListError("The stock changed in the meantime. The newest number is shown now. Check it and try again.");
}
