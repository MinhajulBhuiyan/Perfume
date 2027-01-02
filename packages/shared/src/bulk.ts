// Changing many products at once: the fields, the spreadsheet, and the check before saving. No database here.
// Every value goes through the same rules as in the product form (product-fields.ts).
import { readCsv } from "./csv.ts";
import { parseField, PRODUCT_FIELDS, SIZE_FIELDS } from "./product-fields.ts";
import { money, sizeLabel } from "./products.ts";

type Kind =
  | "size" // a number of one size
  | "choice" // one item of a list
  | "one" // the shop's category that says who it is for: kept as a list of one
  | "many" // some items of a list
  | "notes" // names from the list of notes
  | "text"
  | "yesno";

/** list: where its names are in Lists. set: can be given to many ticked rows at once. column: its heading in the spreadsheet. */
export const BULK = {
  stock: { label: "Stock", kind: "size", column: "New stock", set: true },
  price: { label: "Price", kind: "size", column: "New price" },
  sale_price: { label: "Sale price", kind: "size", column: "New sale price", set: true },
  low_stock_limit: { label: "Low-stock level", kind: "size", set: true },
  type_id: { label: "Product type", kind: "choice", list: "type_id", column: "Product type", set: true },
  gender: { label: "Gender", kind: "one", list: "gender", column: "Gender", set: true },
  main_family_id: { label: "Fragrance family", kind: "choice", list: "main_family_id", column: "Fragrance family", set: true },
  origin_country_id: { label: "Country of origin", kind: "choice", list: "origin_country_id", column: "Country of origin", set: true },
  concentration_id: { label: "Concentration", kind: "choice", list: "concentration_id", column: "Concentration", set: true },
  visible: { label: "Visible", kind: "yesno", set: true },
  top_notes: { label: "Top notes", kind: "notes", list: "notes", column: "Top notes" },
  heart_notes: { label: "Heart notes", kind: "notes", list: "notes", column: "Heart notes" },
  base_notes: { label: "Base notes", kind: "notes", list: "notes", column: "Base notes" },
  longevity_id: { label: "Longevity", kind: "choice", list: "longevity_id", column: "Longevity" },
  sillage: { label: "Sillage", kind: "text", column: "Sillage" },
  projection: { label: "Projection", kind: "text", column: "Projection" },
  seasons: { label: "Season", kind: "many", list: "seasons", column: "Season" },
  occasions: { label: "Occasion", kind: "many", list: "occasions", column: "Occasion" },
  description: { label: "Description", kind: "text", column: "Description" },
} as const satisfies Record<string, { label: string; kind: Kind; list?: string; column?: string; set?: true }>;
export type BulkField = keyof typeof BULK;
type ListKey = "type_id" | "gender" | "main_family_id" | "origin_country_id" | "concentration_id" | "longevity_id" | "seasons" | "occasions" | "notes";
const FIELDS = Object.keys(BULK) as BulkField[];
const infoOf = (f: BulkField): { label: string; kind: Kind; list?: ListKey; column?: string; set?: true } => BULK[f];
export const isBulkField = (v: unknown): v is BulkField => typeof v === "string" && Object.hasOwn(BULK, v);
/** The details first, then the numbers. */
export const SET_FIELDS = FIELDS.filter((f) => infoOf(f).set).sort((a, b) => Number(infoOf(a).kind === "size") - Number(infoOf(b).kind === "size"));

/** What can be missing, as the database names it (view bulk_sizes). */
export const MISSING = {
  stock: "Stock number", picture: "Picture", description: "Description", notes: "Notes", type_id: "Product type", gender: "Gender", main_family_id: "Fragrance family",
  origin_country_id: "Country of origin", concentration_id: "Concentration", longevity_id: "Longevity", sillage: "Sillage", projection: "Projection", seasons: "Season", occasions: "Occasion",
} as const;
export type Missing = keyof typeof MISSING;
export const isMissing = (v: unknown): v is Missing => typeof v === "string" && Object.hasOwn(MISSING, v);

/** One size with the details of its product. */
export type BulkRow = {
  id: number; product_id: string; name: string; brand: string; image: string; ml: number; units: number; price: number; sale_price: number | null; stock: number | null; reserved: number;
  low_stock_limit: number | null; visible: boolean; type_id: number | null; main_family_id: number | null; second_family_id: number | null; origin_country_id: number | null; origin_city_id: number | null;
  concentration_id: number | null; longevity_id: number | null; top_notes: string[]; heart_notes: string[]; base_notes: string[]; sillage: string; projection: string; description: string;
  gender: number[]; seasons: number[]; occasions: number[];
};
type Named = { id: number; name: string };
export type Lists = Record<ListKey, Named[]> & { brands: string[]; old: { list: string; name: string; id: number }[] };

/** What was typed for one size, or for one product (size: null). row: in the spreadsheet, or 0. */
export type Edit = { row: number; product: string; size: string | null; values: Partial<Record<BulkField, string>>; stockSeen?: string };
type Stored = string | number | boolean | null | string[] | number[];
/** One value to save, as the database function wants it. */
export type Item = { p: string; s: number | null; f: BulkField; old: Stored; new: Stored };
export type Line = { product: string; name: string; size: string; field: string; from: string; to: string; big: boolean };
export type Trouble = { row: number; name: string; text: string };
export type Checked = { items: Item[]; lines: Line[]; errors: Trouble[]; warnings: Trouble[] };

/** Typed in place of a sale price: the sale ends. */
export const NO_SALE = "none";
/** A price that changes by more than this, or a sale price that is this much lower than the price, is asked about first. */
export const BIG_CHANGE = 0.3;
/** Stays below the 4.5 MB that the host accepts. */
export const MAX_CSV = 4_000_000;
export const MAX_ROWS = 5000;

// Words and values -------------------------------------------------------------------------------------

// A dash can be typed or pasted in many ways: "2–4 hours".
const plain = (v: string) => v.normalize("NFC").replace(/[\u2010-\u2015\u2212]/g, "-").replace(/\s+/g, " ").trim().toLowerCase();
const OLD_LIST: Partial<Record<ListKey, string>> = { type_id: "product_types", main_family_id: "families", notes: "notes" };
const ALSO: Record<string, string> = { "for him": "men", "for her": "women" };

/** Finds items by name, also by a name from before a renaming. */
function finder(lists: Lists) {
  const maps = new Map<ListKey, Map<string, Named>>();
  return (list: ListKey, typed: string): Named | undefined => {
    let map = maps.get(list);
    if (!map) {
      const byId = new Map(lists[list].map((x) => [x.id, x]));
      const before = lists.old.filter((o) => o.list === OLD_LIST[list] && byId.has(o.id)).map((o) => [plain(o.name), byId.get(o.id)!] as const);
      maps.set(list, (map = new Map([...before, ...lists[list].map((x) => [plain(x.name), x] as const)])));
    }
    const name = plain(typed);
    return map.get(name) ?? (list === "gender" ? map.get(ALSO[name] ?? "") : undefined);
  };
}

const rules = new Map([...PRODUCT_FIELDS, ...SIZE_FIELDS].map((f) => [f.key, f]));
const typedList = (text: string) => text.split(/[,;\n]/).map((v) => v.trim()).filter(Boolean);
const quote = (names: string[]) => names.map((n) => `“${n.slice(0, 60)}”`).join(", ");

/** The value to store. Throws the message to show. */
function read(f: BulkField, text: string, find: ReturnType<typeof finder>): Stored {
  const { kind, list, label } = infoOf(f);
  const unknown = (names: string[]) => `${label}: ${quote(names)} ${names.length > 1 ? "are" : "is"} not in your list. Correct it, or add it to the list first.`;
  if (text.includes("\ufffd")) throw `${label}: some letters cannot be read. Save the file as “CSV UTF-8” and try again.`;
  const byRule = (v: string) => {
    try {
      return parseField(rules.get(f)!, v) as Stored;
    } catch (message) {
      if (typeof message !== "string") throw message;
      throw message.startsWith(label) ? message : `${label}: ${message}`;
    }
  };
  switch (kind) {
    case "size":
      if (f === "sale_price" && plain(text) === NO_SALE) return null;
      return byRule(f === "price" || f === "sale_price" ? text.replace(/^\s*£\s*/, "") : text);
    case "yesno": {
      const word = plain(text);
      if (word !== "yes" && word !== "no") throw `${label}: write yes or no.`;
      return word === "yes";
    }
    case "choice": {
      const found = find(list!, text);
      if (!found) throw unknown([text.trim()]);
      return found.id;
    }
    case "one": {
      const found = find(list!, text);
      if (!found) throw unknown([text.trim()]);
      return [found.id];
    }
    case "many":
    case "notes": {
      const typed = typedList(text);
      const found = typed.map((t) => find(list!, t));
      const wrong = typed.filter((_, i) => !found[i]);
      if (wrong.length) throw unknown(wrong);
      if (kind === "many") return [...new Set(found.map((x) => x!.id))].sort((a, b) => a - b);
      const names = [...new Set(found.map((x) => x!.name))];
      const { max } = rules.get(f)!;
      if (max && names.length > max) throw `${label}: at most ${max} notes.`;
      return names;
    }
    case "text":
      return byRule(text);
  }
}

/** A stored value in words. */
export function words(f: BulkField, value: Stored, lists: Lists): string {
  const { kind, list } = infoOf(f);
  const name = (id: unknown) => lists[list!].find((x) => x.id === id)?.name ?? "";
  if (value === null || value === "") return "";
  if (f === "price" || f === "sale_price") return money(Number(value));
  if (kind === "yesno") return value ? "Yes" : "No";
  if (kind === "choice") return name(value);
  if (kind === "one" || kind === "many") return (value as number[]).map(name).join(", ");
  return Array.isArray(value) ? value.join(", ") : String(value);
}

// The check --------------------------------------------------------------------------------------------

/** The price of a size after these changes. */
const priceOf = (row: BulkRow, found: Map<string, { item: Item }>) => Number(found.get(`${row.id}|price`)?.item.new ?? row.price);
const same = (a: Stored, b: Stored) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Compares what was typed with what is stored now. Gives only what is different.
 * A row with a mistake is left out as a whole. clear: in the panel's table, an empty number means "not counted"; in a spreadsheet it means "do not change".
 */
export function check(edits: Edit[], rows: BulkRow[], lists: Lists, clear = false): Checked {
  const find = finder(lists);
  const sizes = new Map(rows.map((r) => [String(r.id), r]));
  const products = new Map<string, BulkRow>();
  for (const r of rows) if (!products.has(r.product_id)) products.set(r.product_id, r);
  const errors: Trouble[] = [];
  const warnings: Trouble[] = [];
  type Found = { item: Item; row: BulkRow; edit: Edit };
  const found = new Map<string, Found>();
  const bad = new Set<Edit>();
  const wrong = (edit: Edit, name: string, text: string) => {
    bad.add(edit);
    errors.push({ row: edit.row, name, text });
  };

  for (const edit of edits) {
    const own = edit.size ? sizes.get(edit.size) : undefined;
    const product = own ?? products.get(edit.product);
    const label = product ? `${product.name}${own ? `, ${sizeLabel(own)}` : ""}` : edit.product;
    if (!edit.product || !products.has(edit.product)) {
      wrong(edit, edit.product, edit.product ? "This product ID is not in the database." : "The product ID is empty.");
      continue;
    }
    if (edit.size && !own) {
      wrong(edit, products.get(edit.product)!.name, `The size ID “${edit.size.slice(0, 40)}” is not in the database.`);
      continue;
    }
    if (own && own.product_id !== edit.product) {
      wrong(edit, label, "The product ID and the size ID do not belong together.");
      continue;
    }
    for (const f of FIELDS) {
      const text = edit.values[f];
      if (text === undefined) continue;
      const empty = text.trim() === "";
      const perSize = infoOf(f).kind === "size";
      if (empty && !(clear && perSize)) continue;
      if (perSize && !own) {
        wrong(edit, label, `${infoOf(f).label}: the size ID is empty.`);
        continue;
      }
      let value: Stored;
      try {
        value = read(f, text, find);
      } catch (message) {
        if (typeof message !== "string") throw message;
        wrong(edit, label, message);
        continue;
      }
      const old = product![f] as Stored;
      // A text that is only written differently (spaces, line ends) is not a change.
      if (same(value, old) || (infoOf(f).kind === "text" && same(value, parseField(rules.get(f)!, old) as Stored))) continue;
      const problem =
        f === "main_family_id" && value === product!.second_family_id ? "Fragrance family: this is already the second family. Change it in the product form."
        : f === "origin_country_id" && product!.origin_city_id !== null ? "Country of origin: this product also has a city. Change both in the product form."
        : "";
      if (problem) {
        wrong(edit, label, problem);
        continue;
      }
      const key = `${perSize ? own!.id : edit.product}|${f}`;
      const before = found.get(key);
      if (before && !same(before.item.new, value)) {
        wrong(edit, label, `${infoOf(f).label}: row ${before.edit.row} says something else for the same ${perSize ? "size" : "product"}.`);
        wrong(before.edit, label, `${infoOf(f).label}: row ${edit.row} says something else for the same ${perSize ? "size" : "product"}.`);
        continue;
      }
      if (!before) found.set(key, { item: { p: edit.product, s: perSize ? own!.id : null, f, old, new: value }, row: product!, edit });
    }
  }

  // A sale price has to stay below the price, as both will be.
  for (const { item, row, edit } of found.values()) {
    if (item.f !== "price" && item.f !== "sale_price") continue;
    const next = (f: "price" | "sale_price") => { const change = found.get(`${row.id}|${f}`); return change ? (change.item.new as number | null) : row[f]; };
    const price = next("price")!, sale = next("sale_price");
    if (sale === null || sale < price || (item.f === "price" && found.has(`${row.id}|sale_price`))) continue; // said once, at the sale price
    wrong(edit, `${row.name}, ${sizeLabel(row)}`, item.f === "price" ? `Price: it must be higher than the sale price, ${money(sale)}.` : `Sale price: it must be lower than the price, ${money(price)}.`);
  }

  const items: Item[] = [];
  const lines: Line[] = [];
  for (const { item, row, edit } of found.values()) {
    if (bad.has(edit)) continue;
    const size = item.s === null ? "" : sizeLabel(row);
    const name = size ? `${row.name}, ${size}` : row.name;
    if (item.f === "stock") {
      const seen = edit.stockSeen?.trim();
      if (item.new !== null && Number(item.new) < row.reserved) warnings.push({ row: edit.row, name, text: `The new stock is ${item.new}, but ${row.reserved} are kept for orders.` });
      if (seen !== undefined && seen !== String(row.stock ?? "")) warnings.push({ row: edit.row, name, text: `The stock was ${seen || "empty"} in your file, and is ${row.stock ?? "empty"} now. Is ${item.new} still right?` });
    }
    items.push(item);
    lines.push({ product: item.p, name: row.name, size, field: infoOf(item.f).label, from: words(item.f, item.old, lists), to: words(item.f, item.new, lists), big: (item.f === "price" && Math.abs(Number(item.new) - Number(item.old)) / Number(item.old) > BIG_CHANGE + 1e-9) || (item.f === "sale_price" && item.new !== null && 1 - Number(item.new) / priceOf(row, found) > BIG_CHANGE + 1e-9) });
  }
  errors.sort((a, b) => a.row - b.row);
  return { items, lines, errors, warnings };
}

// The spreadsheet --------------------------------------------------------------------------------------

const ID = "Product ID";
const SIZE_ID = "Size ID";
const STOCK_NOW = "Stock now";
const COLUMNS = FIELDS.filter((f) => infoOf(f).column);
/** Only to read: what is in them is never saved. */
const INFO = ["Name", "Brand", "Size", STOCK_NOW, "Price now", "Sale price now"];
const HEADINGS = [ID, SIZE_ID, "Name", "Brand", "Size", STOCK_NOW, BULK.stock.column, "Price now", BULK.price.column, "Sale price now", BULK.sale_price.column, ...COLUMNS.filter((f) => infoOf(f).kind !== "size").map((f) => infoOf(f).column!)];

/** The rows of the file. New stock, New price and New sale price start empty; the other details are filled in with what is stored. */
export function sheet(rows: BulkRow[], lists: Lists): string[][] {
  const details = COLUMNS.filter((f) => infoOf(f).kind !== "size");
  return [HEADINGS, ...rows.map((r) => [r.product_id, String(r.id), r.name, r.brand, sizeLabel(r), String(r.stock ?? ""), "", r.price.toFixed(2), "", r.sale_price?.toFixed(2) ?? "", "", ...details.map((f) => words(f, r[f] as Stored, lists))])];
}

/** What is filled in, or why the file cannot be used. unused: headings that we do not know. */
export function readSheet(text: string): { edits: Edit[]; unused: string[] } | { problem: string } {
  const rows = readCsv(text);
  if (!rows) return { problem: "This file is damaged: a text starts with a quote that never ends. Save it again as CSV." };
  const heads = (rows[0]?.cells ?? []).map((h) => h.trim());
  const at = (name: string) => heads.findIndex((h) => plain(h) === plain(name));
  if (at(ID) < 0 || at(SIZE_ID) < 0) return { problem: `The first row must have the headings “${ID}” and “${SIZE_ID}”. Download the file here, and fill that one in.` };
  const twice = heads.find((h, i) => h && heads.findIndex((o) => plain(o) === plain(h)) < i);
  if (twice) return { problem: `The heading “${twice.slice(0, 60)}” is there twice.` };
  if (rows.length - 1 > MAX_ROWS) return { problem: `This file has ${rows.length - 1} rows. Use at most ${MAX_ROWS} in one file.` };
  const known = new Map(COLUMNS.map((f) => [f, at(infoOf(f).column!)] as const).filter(([, i]) => i >= 0));
  if (!known.size) return { problem: "There is no column to fill in, such as “New stock” or “Gender”." };

  const seen = at(STOCK_NOW);
  const edits = rows.slice(1).filter((r) => r.cells.some((c) => c.trim())).map(({ row, cells }): Edit => ({
    row,
    product: (cells[at(ID)] ?? "").trim(),
    size: (cells[at(SIZE_ID)] ?? "").trim() || null,
    values: Object.fromEntries([...known].map(([f, i]) => [f, cells[i] ?? ""])),
    ...(seen >= 0 ? { stockSeen: cells[seen] ?? "" } : {}),
  }));
  const all = [...HEADINGS, ...INFO].map(plain);
  return { edits, unused: heads.filter((h) => h && !all.includes(plain(h))) };
}
