// The owner's own texts and pictures in Supabase, for the operator panel. Server only, with the secret key.
import { check, ListError } from "./list-store.ts";
import { MAX_SENT, readPicture, sizeProblem, type PictureKind } from "./picture.ts";
import { richValue } from "./rich.ts";
import {
  BUSINESS, categoryField, FEATURED_TITLE, HOME, MAX_FEATURED, pageInfo, PAGES, parseBanner, parsePage, parseSite,
  type BannerRow, type Content, type Errors, type Featured, type PageRow, type PageSlug,
} from "./site.ts";
import { adminClient as db, photoBucket } from "./supabase.ts";

/** The database does not have these tables yet: their migration file did not run. */
export class NotReady extends ListError {
  constructor() {
    super("The database is not ready for this part yet.");
  }
}
type Problem = { code?: string; message: string } | null;
export const checked = (error: Problem) => {
  if (["PGRST202", "PGRST205", "42P01"].includes(error?.code ?? "")) throw new NotReady();
  check(error);
};

// Pictures --------------------------------------------------------------------------------------------

const ours = (link: string) => link.startsWith(photoBucket().getPublicUrl("").data.publicUrl);

/** Looks at the file itself, and keeps it only when it is a picture that fits. */
export async function storePicture(bytes: Uint8Array, kind: PictureKind): Promise<{ link: string } | { error: string }> {
  if (bytes.length > MAX_SENT) return { error: "This picture is too large." };
  const picture = readPicture(bytes);
  if (!picture) return { error: "This file is not a photo. Choose a JPG, PNG or WebP." };
  const problem = sizeProblem(kind, picture.width, picture.height);
  if (problem) return { error: problem };
  const path = `${crypto.randomUUID()}.${picture.type}`;
  const { error } = await photoBucket().upload(path, bytes, { contentType: picture.mime, cacheControl: "31536000" });
  if (error) throw new Error(error.message);
  return { link: photoBucket().getPublicUrl(path).data.publicUrl };
}

// Website settings and home page ----------------------------------------------------------------------

type HomeContent = Content & { featured_products?: string[]; featured_collection?: string; category_pictures?: Record<string, string> };

async function readPart(part: "business" | "home") {
  const { data, error } = await db().from("site").select("content").eq("part", part).maybeSingle();
  checked(error);
  return (data?.content ?? {}) as HomeContent;
}
async function writePart(part: "business" | "home", content: object) {
  const { error } = await db().from("site").upsert({ part, content });
  checked(error);
}

export const getBusiness = (): Promise<Content> => readPart("business");

export async function saveBusiness(input: Record<string, unknown>): Promise<Errors | undefined> {
  const { content, errors } = parseSite(BUSINESS.flatMap((s) => s.fields), input, ours);
  if (Object.keys(errors).length) return errors;
  // Contact may be online with nothing but these details.
  const contact = (await getPages()).find((p) => p.slug === "contact");
  if (contact?.published && !contact.body && !contact.rich && !reachable(content)) return { form: "Not saved: the Contact page is published and shows only these details. Keep one of them, or make that page a draft first." };
  await writePart("business", content);
}

const reachable = (c: Content) => !!(c.email || c.phone || c.whatsapp || c.address);

export type Picked = { id: string; name: string; note: string; image: string };
type Found = { id: string; name: string; image: string; visible: boolean; brands: { name: string; active: boolean } | null };
const asPicked = (p: Found): Picked => ({ id: p.id, name: p.name, image: p.image, note: [p.brands?.name, (!p.visible || p.brands?.active === false) && "hidden from the shop, so not shown"].filter(Boolean).join(" · ") });
const PICKED = "id, name, image, visible, brands(name, active)";

/** Products to choose from, by a part of the name. */
export async function findPicks(q: string): Promise<Picked[]> {
  const words = q.trim().slice(0, 80).split(/\s+/).filter(Boolean).slice(0, 6);
  if (!words.length) return [];
  let request = db().from("products").select(PICKED);
  for (const w of words) request = request.ilike("name", `%${w.replace(/[\\%_]/g, "\\$&")}%`);
  const { data, error } = await request.order("name").limit(8);
  check(error);
  return (data as unknown as Found[]).map(asPicked);
}

export type HomeForm = { values: Content; featured: Featured; picks: Picked[]; categories: string[]; collections: { id: string; name: string }[] };

export async function getHome(): Promise<HomeForm> {
  const [content, categories, collections] = await Promise.all([
    readPart("home"),
    db().from("categories").select("name").order("position").order("name"),
    db().from("collections").select("id, name").order("position").order("name"),
  ]);
  check(categories.error ?? collections.error);
  const { featured_products: ids = [], featured_collection = "", category_pictures = {}, ...values } = content;
  const { data, error } = ids.length ? await db().from("products").select(PICKED).in("id", ids) : { data: [], error: null };
  check(error);
  const found = (data as unknown as Found[]).map(asPicked);
  const picks = ids.flatMap((id) => found.find((p) => p.id === id) ?? []); // one that was deleted is gone here too
  return {
    values: { ...values, ...Object.fromEntries(Object.entries(category_pictures).map(([name, link]) => [categoryField(name, "").key, link])) },
    featured: { products: picks.map((p) => p.id), collection: featured_collection },
    picks,
    categories: categories.data!.map((c) => c.name as string),
    collections: collections.data!.map((c) => ({ id: String(c.id), name: c.name as string })),
  };
}

export async function saveHome(input: Record<string, unknown>, featured: Featured): Promise<Errors | undefined> {
  const { data, error } = await db().from("categories").select("name");
  check(error);
  const names = data!.map((c) => c.name as string);
  const { content, errors } = parseSite([...HOME.flatMap((s) => s.fields), FEATURED_TITLE], input, ours);
  const pictures = parseSite(names.map((n) => categoryField(n, n)), input, ours);
  const products = [...new Set(featured.products)];
  if (products.length > MAX_FEATURED) errors.featured = `At most ${MAX_FEATURED} products.`;
  if (featured.collection) {
    const found = await db().from("collections").select("id").eq("id", featured.collection);
    check(found.error);
    if (!found.data!.length) errors.featured = "This collection is no longer in the list. Choose another one.";
  }
  Object.assign(errors, pictures.errors);
  if (Object.keys(errors).length) return errors;
  await writePart("home", {
    ...content,
    ...(products.length && { featured_products: products }),
    ...(featured.collection && !products.length && { featured_collection: featured.collection }),
    category_pictures: Object.fromEntries(names.flatMap((n) => (pictures.content[categoryField(n, n).key] ? [[n, pictures.content[categoryField(n, n).key]]] : []))),
  });
}

// Information pages -----------------------------------------------------------------------------------

/** Every information page. One that was never saved is a draft with the text it starts with. */
export async function getPages(): Promise<PageRow[]> {
  const { data, error } = await db().from("pages").select("slug, title, body, rich, meta_description, published");
  checked(error);
  return PAGES.map(({ slug, title, start }) => (data as PageRow[]).find((p) => p.slug === slug) ?? { slug, title, body: "", rich: { type: "doc", content: [...start] }, meta_description: "", published: false });
}

/** One page as the form shows it. */
export async function getPage(slug: PageSlug): Promise<Content> {
  const page = (await getPages()).find((p) => p.slug === slug)!;
  return { title: page.title, body: richValue(page.body, page.rich), meta_description: page.meta_description, published: page.published ? "yes" : "" };
}

export async function savePage(slug: PageSlug, input: Record<string, unknown>): Promise<Errors | undefined> {
  const parsed = parsePage(slug, input, slug === "contact" && reachable(await getBusiness()));
  if ("errors" in parsed) return parsed.errors;
  const { error } = await db().from("pages").upsert({ ...parsed.row, updated_at: new Date().toISOString() });
  if ((error as Problem)?.code === "23514") return { published: `Not published: something between [ ] on the page ${pageInfo(slug).title} is not filled in yet.` };
  checked(error);
}

// Banners ---------------------------------------------------------------------------------------------

const COLUMNS = "id, title, text, link, button, image_wide, image_tall, image_alt, active, starts_on, ends_on, position";
const noBanner = () => new ListError("This banner was deleted in the meantime.");

/** In the order in which the shop chooses. */
export async function getBanners(): Promise<BannerRow[]> {
  const { data, error } = await db().from("banners").select(COLUMNS).order("position").order("id");
  checked(error);
  return data as BannerRow[];
}

/** One banner as the form shows it. */
export async function getBanner(id: string): Promise<Content | undefined> {
  const { data, error } = await db().from("banners").select(COLUMNS).eq("id", id).maybeSingle();
  checked(error);
  return data ? Object.fromEntries(Object.entries(data).map(([key, v]) => [key, key === "active" ? (v ? "yes" : "") : String(v ?? "")])) : undefined;
}

/** Adds a banner (id null) or changes one. */
export async function saveBanner(id: string | null, input: Record<string, unknown>): Promise<Errors | undefined> {
  const { row, errors } = parseBanner(input, ours);
  if (!row) return errors;
  const { data, error } = await (id ? db().from("banners").update(row).eq("id", id) : db().from("banners").insert(row)).select("id");
  checked(error);
  if (!data?.length) throw noBanner();
}

export async function switchBanner(id: string, active: boolean) {
  const { data, error } = await db().from("banners").update({ active }).eq("id", id).select("id");
  checked(error);
  if (!data?.length) throw noBanner();
}

export async function removeBanner(id: string) {
  const { error } = await db().from("banners").delete().eq("id", id);
  checked(error);
}
