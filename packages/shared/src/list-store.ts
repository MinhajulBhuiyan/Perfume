// Reads and writes the panel's lists in Supabase. Server only, with the secret key.
import { hasOrder, listInfo, parseItem, usageText, type Choice, type Choices, type Errors, type Item, type ListName, type Usage, type Values } from "./lists.ts";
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
  let request = db().from(list).select(`id, name${about ? `, ${about.select}` : ""}`, { count: "exact" });
  if (q.trim()) request = request.ilike("name", likeText(q));
  if (hasOrder(list)) request = request.order("position");
  const { data, count, error, status } = await request.order("name").order("id").range((page - 1) * perPage, page * perPage - 1);
  if (status !== 416) check(error); // a page past the end is simply empty
  const rows = (data ?? []) as unknown as (Row & { about?: { name: string } | null })[];
  const usage = rows.length ? await usageOf(list, rows.map((r) => r.id)) : new Map<string, Usage>();
  return { items: rows.map((r) => ({ id: String(r.id), name: r.name, about: r.about?.name ?? "", usage: usage.get(String(r.id)) ?? [] })), total: count ?? 0 };
}

/** One item as the form shows it. */
export async function getItem(list: ListName, id: string): Promise<Values | undefined> {
  const { data, error } = await db().from(list).select(list === "countries" ? "*, regions!region_id(name)" : "*").eq("id", id).maybeSingle();
  check(error);
  if (!data) return;
  const row = data as unknown as Record<string, unknown> & { regions?: { name: string } };
  if (list === "countries") row.region = row.regions?.name;
  return Object.fromEntries(listInfo(list).fields.map((f) => [f.key, String(row[f.key] ?? "")]));
}

/** What the form offers for each choice, and the names it suggests. */
export async function getChoices(list: ListName, id?: string): Promise<Choices> {
  const fields = listInfo(list).fields.filter((f) => f.from ?? f.suggest);
  const found = await Promise.all(
    fields.map(async (f): Promise<[string, Choice[]]> => {
      const table = (f.from ?? f.suggest)!;
      const columns = table === "cities" ? "id, name, country_id" : table === "families" ? "id, name, parent_id" : "id, name";
      const { data, error } = await db().from(table).select(columns).order(table === "brand_types" ? "position" : "name");
      check(error);
      let rows = (data ?? []) as unknown as (Row & { country_id?: number; parent_id?: number | null })[];
      // A parent is never the family itself, nor a family that has a parent: that could go round in a circle.
      if (table === "families") {
        const now = rows.find((r) => String(r.id) === id)?.parent_id;
        rows = rows.filter((r) => String(r.id) !== id && (!r.parent_id || r.id === now));
      }
      return [f.key, rows.map((r) => ({ id: String(r.id), name: r.name, country: r.country_id ? String(r.country_id) : undefined }))];
    }),
  );
  return Object.fromEntries(found);
}

/** Adds an item (id null) or changes one. Gives the errors, or nothing when it is saved. */
export async function saveItem(list: ListName, id: string | null, input: Record<string, unknown>): Promise<Errors | undefined> {
  const parsed = parseItem(list, input);
  if (!parsed.ok) return parsed.errors;
  const { row } = parsed;
  const { one } = listInfo(list);

  if (row.parent_id) {
    const allowed = (await getChoices(list, id ?? undefined)).parent_id;
    if (!allowed.some((c) => c.id === String(row.parent_id))) return { parent_id: "Choose another parent family." };
  }
  if (hasOrder(list) && row.position === null) {
    const { data, error } = await db().from(list).select("position").order("position", { ascending: false }).limit(1);
    check(error);
    row.position = Math.min(9999, ((data?.[0] as { position: number } | undefined)?.position ?? 0) + 1);
  }

  let error: Problem;
  let found = true;
  if (list === "countries") {
    ({ error } = await db().rpc("save_country", { id, ...row }));
    if (error?.code === "P0001" && /continent/.test(error.message)) return { continent: "This is a new region. Enter its continent." };
  } else if (id) {
    const result = await db().from(list).update(row).eq("id", id).select("id");
    error = result.error;
    found = !!result.data?.length;
  } else ({ error } = await db().from(list).insert(row));

  if (error?.code === "23505") {
    if (error.message.includes("_code_")) return { code: "Another country already has this code." };
    return { name: `There is already a ${one} with this name.` };
  }
  if (error?.code === "23503") {
    if (list === "cities" && id) return { country_id: "The country cannot be changed while this city is in use." };
    return { form: "One of the choices is no longer in its list. Reload the page and choose again." };
  }
  check(error);
  if (!found) throw gone();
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
