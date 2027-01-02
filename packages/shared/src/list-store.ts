// Reads and writes the panel's lists in Supabase. Server only, with the secret key.
import { hasOrder, hasState, listInfo, parseItem, usageText, type Choice, type Choices, type Errors, type Item, type ListName, type Usage, type Values } from "./lists.ts";
import { richValue, type RichDoc } from "./rich.ts";
import { adminClient as db, likeText } from "./supabase.ts";

type Problem = { code?: string; message: string; details?: string | null } | null;
type Row = Record<string, unknown> & { id: number; name: string };

/** A message meant for the person using the panel. Any other error stays in the server log. */
export class ListError extends Error {}
export const check = (error: Problem) => {
  if (!error) return;
  if (error.code === "P0001") throw new ListError(error.message); // written in our own database functions
  throw new Error(error.message);
};
/** The name as a choice shows it. */
export const withState = (name: string, active?: boolean) => (active === false ? `${name} (inactive)` : name);
const gone = () => new ListError("This item is no longer in the list.");

async function usageOf(list: ListName, ids: (string | number)[]) {
  const { data, error } = await db().from("item_usage").select("item_id, what, count").eq("list", list).in("item_id", ids);
  check(error);
  const usage = new Map<string, Usage>();
  // Products first.
  for (const u of (data ?? []).sort((a, b) => Number(b.what === "product") - Number(a.what === "product")))
    usage.set(String(u.item_id), [...(usage.get(String(u.item_id)) ?? []), { what: u.what, count: u.count }]);
  return usage;
}

export async function findItems(list: ListName, { q = "", page = 1, perPage = 50 }): Promise<{ items: Item[]; total: number }> {
  const { about } = listInfo(list);
  const state = hasState(list) ? `, active${list === "brands" ? ", featured" : ""}` : "";
  let request = db().from(list).select(`id, name${state}${about ? `, ${about.select}` : ""}`, { count: "exact" });
  if (q.trim()) request = request.ilike("name", likeText(q));
  if (hasOrder(list)) request = request.order("position");
  const { data, count, error, status } = await request.order("name").order("id").range((page - 1) * perPage, page * perPage - 1);
  if (status !== 416) check(error); // a page past the end is simply empty
  const rows = (data ?? []) as unknown as (Row & { about?: { name: string } | null; active?: boolean; featured?: boolean })[];
  const usage = rows.length ? await usageOf(list, rows.map((r) => r.id)) : new Map<string, Usage>();
  return { items: rows.map((r) => ({ id: String(r.id), name: r.name, about: r.about?.name ?? "", usage: usage.get(String(r.id)) ?? [], marks: [r.active === false && "Inactive", r.featured && "Featured"].filter((m): m is string => !!m) })), total: count ?? 0 };
}

// A place inside another: the field where its name is typed, and where it is kept.
const PARENTS: Partial<Record<ListName, { field: string; table: "regions" | "continents"; column: string }>> = {
  countries: { field: "region", table: "regions", column: "region_id" },
  regions: { field: "continent", table: "continents", column: "continent_id" },
};

/** The region or continent with this name. Undefined when there is none yet. */
async function placeId(table: "regions" | "continents", name: string): Promise<number | undefined> {
  const { data, error } = await db().from(table).select("id").ilike("name", name.replace(/[\\%_]/g, "\\$&")).limit(1);
  check(error);
  return data?.[0]?.id;
}
async function addPlace(table: "regions" | "continents", row: Record<string, unknown>): Promise<number> {
  const { data, error } = await db().from(table).insert(row).select("id").single();
  check(error);
  return data!.id;
}

/** One item as the form shows it. */
export async function getItem(list: ListName, id: string): Promise<Values | undefined> {
  const parent = PARENTS[list];
  const { data, error } = await db().from(list).select(parent ? `*, parent:${parent.table}!${parent.column}(name)` : "*").eq("id", id).maybeSingle();
  check(error);
  if (!data) return;
  const row = data as unknown as Record<string, unknown> & { parent?: { name: string }; rich?: Record<string, RichDoc> };
  if (parent) row[parent.field] = row.parent?.name;
  return Object.fromEntries(
    listInfo(list).fields.map((f) => [f.key, f.kind === "rich" ? richValue(row[f.key], row.rich?.[f.key]) : f.kind === "check" ? (row[f.key] ? "yes" : "") : String(row[f.key] ?? "")]),
  );
}

/** What the form offers for each choice, and the names it suggests. A late field has an empty list here when the database has it. */
export async function getChoices(list: ListName, id?: string): Promise<Choices> {
  const fields = listInfo(list).fields.filter((f) => f.from ?? f.suggest ?? f.late);
  const found = await Promise.all(
    fields.map(async (f): Promise<[string, Choice[] | undefined]> => {
      if (f.late) {
        const { error } = await db().from(list).select(f.key).limit(1);
        if (error?.code === "42703") return [f.key, undefined];
        check(error);
        return [f.key, []];
      }
      const table = (f.from ?? f.suggest)!;
      const columns = { cities: "id, name, active, country_id", countries: "id, name, active, about:regions!region_id(name)", families: "id, name, parent_id" }[table as string] ?? "id, name";
      const { data, error } = await db().from(table).select(columns).order(table === "brand_types" ? "position" : "name");
      check(error);
      let rows = (data ?? []) as unknown as (Row & { country_id?: number; parent_id?: number | null; active?: boolean; about?: { name: string } })[];
      // A parent is never the family itself, nor a family that has a parent: that could go round in a circle.
      if (table === "families") {
        const now = rows.find((r) => String(r.id) === id)?.parent_id;
        rows = rows.filter((r) => String(r.id) !== id && (!r.parent_id || r.id === now));
      }
      return [f.key, rows.map((r) => ({ id: String(r.id), name: withState(r.name, r.active), country: r.country_id ? String(r.country_id) : undefined, region: r.about?.name }))];
    }),
  );
  return Object.fromEntries(found.filter((entry): entry is [string, Choice[]] => !!entry[1]));
}

/** How many products the shop hides when this brand is made inactive. Undefined when it is inactive already. */
async function hiddenBy(brand: string): Promise<number | undefined> {
  const { data, error } = await db().from("brands").select("slug, active").eq("id", brand).maybeSingle();
  check(error);
  if (!data?.active) return;
  const found = await db().from("shop_products").select("id", { count: "exact", head: true }).eq("brand_slug", data.slug);
  check(found.error);
  return found.count ?? 0;
}

export type Saved = { id: string } | { errors: Errors } | { hides: number };

/** Adds an item (id null) or changes one. "hides": nothing is saved yet, because that many products would leave the shop. Ask, then call it with sure. */
export async function saveItem(list: ListName, id: string | null, input: Record<string, unknown>, sure = false): Promise<Saved> {
  const parsed = parseItem(list, input);
  if (!parsed.ok) return { errors: parsed.errors };
  const { row } = parsed;
  const { one } = listInfo(list);

  if (row.parent_id) {
    const allowed = (await getChoices(list, id ?? undefined)).parent_id;
    if (!allowed.some((c) => c.id === String(row.parent_id))) return { errors: { parent_id: "Choose another parent family." } };
  }
  if (hasOrder(list) && row.position === null) {
    const { data, error } = await db().from(list).select("position").order("position", { ascending: false }).limit(1);
    check(error);
    row.position = Math.min(9999, ((data?.[0] as { position: number } | undefined)?.position ?? 0) + 1);
  }

  if (list === "brands" && id && !row.active && !sure) {
    const hides = await hiddenBy(id);
    if (hides !== undefined) return { hides };
  }

  const { continent, region, ...own } = row as Record<string, unknown> & { continent?: string; region?: string };
  if (list === "countries") own.code = own.code || null;
  const parent = PARENTS[list];
  if (parent) {
    let found = await placeId(parent.table, (region ?? continent)!);
    if (!found && list === "countries" && !continent) return { errors: { continent: "This is a new region. Enter its continent." } };
    if (!found) {
      const inside = list === "countries" ? ((await placeId("continents", continent!)) ?? (await addPlace("continents", { name: continent }))) : undefined;
      found = await addPlace(parent.table, inside ? { name: region, continent_id: inside } : { name: continent });
    }
    own[parent.column] = found;
  }

  const store = () => (id ? db().from(list).update(own).eq("id", id) : db().from(list).insert(own)).select("id");
  let { data, error } = await store();
  if (error?.code === "PGRST204") {
    // The form did not show these either.
    for (const f of listInfo(list).fields) if (f.late) delete own[f.key];
    ({ data, error } = await store());
  }
  if (error?.code === "23505") {
    if (error.message.includes("_code_")) return { errors: { code: "Another country already has this code." } };
    return { errors: { name: `There is already a ${one} with this name.` } };
  }
  if (error?.code === "23503") {
    if (list === "cities" && id) return { errors: { country_id: "The country cannot be changed while this city is in use." } };
    return { errors: { form: "One of the choices is no longer in its list. Reload the page and choose again." } };
  }
  check(error);
  if (!data?.length) throw gone();
  return { id: String(data[0].id) };
}

/** Deletes an item that nothing uses. The database itself refuses one that is in use. */
export async function removeItem(list: ListName, id: string) {
  const { data, error } = await db().from(list).delete().eq("id", id).select("id");
  if (error?.code === "23503") {
    const usage = usageText((await usageOf(list, [id])).get(id) ?? []);
    throw new ListError(`Not deleted: it is used by ${usage || "something else"}.`);
  }
  check(error);
  if (!data?.length) throw gone();
}

/** Every note with the number of products that use it. */
export async function notesToMerge(): Promise<(Choice & { products: number })[]> {
  const all: (Choice & { products: number })[] = [];
  for (let page = 1; ; page++) {
    const { items, total } = await findItems("notes", { page, perPage: 200 });
    all.push(...items.map((n) => ({ id: n.id, name: n.name, products: n.usage.find((u) => u.what === "product")?.count ?? 0 })));
    if (!items.length || all.length >= total) return all;
  }
}

/** Gives the number of products that changed. */
export async function mergeNotes(wrong: string, correct: string): Promise<number> {
  const { data, error } = await db().rpc("merge_notes", { wrong, correct });
  check(error);
  return data as number;
}
