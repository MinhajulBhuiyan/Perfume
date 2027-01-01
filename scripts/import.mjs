// Usage: npm run import -- "Afnan"     (one brand)     npm run import -- --all     npm run import -- --totals
// Adds products from the website files in "Shared Folder" (ignored by Git). Safe to run again: a product
// that is already here (matched by the website's product id) is never changed.
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { parseProduct } from "../packages/shared/src/validate.ts";
import { toRow } from "../packages/shared/src/supabase.ts";
import { describe, familiesIn, notesIn, sizeOf, typeOf, websiteProducts } from "./website.mjs";

const path = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const all = websiteProducts();

const brandName = (vendor) => vendor.trim();
const wanted = process.argv[2];
if (!wanted || wanted === "--totals") {
  const totals = {};
  for (const p of all) totals[brandName(p.vendor)] = (totals[brandName(p.vendor)] ?? 0) + 1;
  console.table(Object.fromEntries(Object.entries(totals).sort((a, b) => b[1] - a[1])));
  console.log(all.length, "products,", Object.keys(totals).length, "brands");
  process.exit(0);
}

loadEnvFile(path("apps/admin/.env.local"));
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const bucket = db.storage.from("product-photos");
const check = ({ data, error }) => {
  if (error) throw new Error(error.message);
  return data;
};

// The website is a wholesale shop: sentences about trade buying are left out.
const tradeTalk = /wholesale|bulk|container|retail enquir|retailer|mixed[- ]brand|stockist|\btrade\b|minimum order|before ordering|case quantit/i;
const clean = (html) =>
  (html ?? "")
    .replace(/<\/(p|li|h\d|div)>|<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/&ndash;|&mdash;/g, "-")
    .split(/(?<=[.!?])\s+/)
    .filter((s) => !tradeTalk.test(s))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 2000);

const categoriesOf = (p) =>
  [
    p.tags.includes("Men") && "For Him",
    p.tags.includes("Women") && "For Her",
    p.tags.includes("Unisex") && "Unisex",
    (p.product_type === "Mini Perfume" || p.vendor === "Mini Brand Collection") && "Mini",
  ].filter(Boolean);

const have = new Set();
for (let offset = 0; ; offset += 1000) {
  const files = check(await bucket.list("import", { limit: 1000, offset }));
  files.forEach((f) => have.add(f.name));
  if (files.length < 1000) break;
}

/** Copies one picture to Supabase at 800 px wide, and returns its new link. */
async function copy(image) {
  const old = [...have].find((name) => name.startsWith(`${image.id}.`));
  if (old) return bucket.getPublicUrl(`import/${old}`).data.publicUrl;
  const url = new URL(image.src);
  if (image.width > 800) url.searchParams.set("width", "800");
  const res = await fetch(url, { headers: { accept: "image/webp,image/jpeg,image/png" }, signal: AbortSignal.timeout(30000) });
  const type = res.headers.get("content-type")?.split(";")[0];
  const ext = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png", "image/gif": "gif" }[type];
  if (!res.ok || !ext) throw new Error(`picture not copied (${res.status} ${type})`);
  const name = `${image.id}.${ext}`;
  check(await bucket.upload(`import/${name}`, Buffer.from(await res.arrayBuffer()), { contentType: type, upsert: true }));
  have.add(name);
  await new Promise((done) => setTimeout(done, 300)); // gentle on the picture server
  return bucket.getPublicUrl(`import/${name}`).data.publicUrl;
}

const existing = new Set();
for (let from = 0; ; from += 1000) {
  const rows = check(await db.from("products").select("source_id").order("id").range(from, from + 999));
  rows.forEach((r) => r.source_id && existing.add(r.source_id));
  if (rows.length < 1000) break;
}
/** Finds an item by its name, or by a name it had before it was renamed. (The database does this for brands and notes.) */
async function finder(list) {
  const items = check(await db.from(list).select("id, name"));
  const old = check(await db.from("old_names").select("name, item_id").eq("list", list));
  return (name) => {
    const low = name?.toLowerCase();
    return items.find((i) => i.name.toLowerCase() === low) ?? items.find((i) => i.id === old.find((o) => o.name === low)?.item_id);
  };
}
const typeNamed = await finder("product_types");
const familyNamed = await finder("families");

// Newer on the website = newer here.
const order = new Map([...all].sort((a, b) => a.published_at.localeCompare(b.published_at)).map((p, i) => [p.id, 100 + i]));
const chosen = all.filter((p) => wanted === "--all" || brandName(p.vendor).toLowerCase() === wanted.toLowerCase());
if (!chosen.length) {
  console.error(`No products for "${wanted}".`);
  process.exit(1);
}

const skipped = [];
let added = 0, kept = 0;
for (const p of chosen) {
  if (existing.has(p.id)) {
    kept++;
    continue;
  }
  try {
    if (p.variants.length > 12) throw new Error(`customer chooses 1 of ${p.variants.length} fragrances: the shop has no way to offer that yet`);
    if (p.variants.length > 1 && !p.variants.every((v) => /\d\s?ml/i.test(v.title)))
      throw new Error(`several choices that are not sizes (${p.variants.map((v) => v.title).join(", ")})`);
    const sizes = p.variants.map((v) => {
      const size = sizeOf(p.title, v.title);
      if (!size) throw new Error("no bottle size in ml in its name");
      return { ...size, price: Number(v.price), stock: null }; // "in stock", not counted
    });
    const [image, ...photos] = [...p.images].sort((a, b) => a.position - b.position).slice(0, 13);
    if (!image) throw new Error("no picture");
    const links = [];
    for (const i of [image, ...photos]) links.push(await copy(i));
    const description = describe(clean(p.body_html), p.title, brandName(p.vendor));
    const families = [...new Set(familiesIn(description).map(familyNamed).filter(Boolean))];
    const slug = p.handle.toLowerCase().replace(/[^a-z0-9-]+/g, "-").slice(0, 200);
    const parsed = parseProduct({
      id: slug,
      slug,
      name: p.title,
      brand: brandName(p.vendor),
      categories: categoriesOf(p),
      family: families[0]?.name ?? "",
      line: "",
      description,
      howToWear: "",
      top: [], heart: [], base: [],
      ...notesIn(description),
      sizes,
      image: links[0],
      notesImage: "",
      photos: links.slice(1),
      visible: true,
      bestSeller: false,
      addedOrder: order.get(p.id),
    });
    if (!parsed.ok) throw new Error(Object.values(parsed.errors).join(" "));
    check(await db.rpc("save_product", { product: { ...toRow(parsed.product), source_id: p.id }, is_new: true }));
    added++;
    const type = typeNamed(typeOf(p));
    if (type) check(await db.from("products").update({ type_id: type.id }).eq("id", slug));
    if (families[1]) check(await db.from("products").update({ second_family_id: families[1].id }).eq("id", slug));
    for (const [i, v] of p.variants.entries())
      if (v.sku) check(await db.from("sizes").update({ sku: v.sku }).match({ product_id: slug, ml: sizes[i].ml, units: sizes[i].units }));
  } catch (error) {
    skipped.push(`${p.title}: ${error.message}`);
  }
}
console.log(`Added ${added}, already here ${kept}, skipped ${skipped.length}.`);
for (const line of skipped) console.log(`  skipped - ${line}`);
