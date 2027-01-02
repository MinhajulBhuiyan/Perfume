// Bulk changes, imports, their history and the stock history in Supabase. Server only, with the secret key.
import { createHash } from "node:crypto";
import { BIG_CHANGE, BULK, check, MAX_CSV, readSheet, sheet, words, isBulkField, type BulkRow, type Checked, type Edit, type Line, type Lists, type Missing, type Trouble } from "./bulk.ts";
import { decodeCsv, writeCsv } from "./csv.ts";
import { checked } from "./site-store.ts";
import { adminClient as db, likeText, slowClient } from "./supabase.ts";

const PAGE = 1000; // the most rows that Supabase gives at once
const COLUMNS = "id, product_id, name, brand, image, ml, units, price, sale_price, stock, reserved, low_stock_limit, visible, type_id, main_family_id, second_family_id, origin_country_id, origin_city_id, concentration_id, longevity_id, top_notes, heart_notes, base_notes, sillage, projection, description, gender, seasons, occasions";

export type BulkFilters = { q?: string; brand?: string; type?: string; missing?: string };

function request({ q = "", brand = "", type = "", missing = "" }: BulkFilters) {
  let r = db().from("bulk_sizes").select(COLUMNS, { count: "exact" });
  if (q.trim()) r = r.ilike("search", likeText(q));
  if (brand) r = r.eq("brand", brand);
  if (/^\d{1,15}$/.test(type)) r = r.eq("type_id", type);
  if (missing) r = r.contains("missing", [missing]);
  return r.order("name").order("product_id").order("ml").order("units").order("id");
}

export async function findBulk(filters: BulkFilters, page: number, perPage: number): Promise<{ rows: BulkRow[]; total: number }> {
  const { data, count, error, status } = await request(filters).range((page - 1) * perPage, page * perPage - 1);
  if (status !== 416) checked(error); // a page past the end is simply empty
  return { rows: (data ?? []) as unknown as BulkRow[], total: count ?? 0 };
}

async function allRows(filters: BulkFilters = {}): Promise<BulkRow[]> {
  const first = await findBulk(filters, 1, PAGE);
  const rest = await Promise.all(Array.from({ length: Math.max(0, Math.ceil(first.total / PAGE) - 1) }, (_, i) => findBulk(filters, i + 2, PAGE)));
  return [first, ...rest].flatMap((r) => r.rows);
}

export async function getLists(): Promise<Lists> {
  const { data, error } = await db().rpc("bulk_lists");
  checked(error);
  return data as Lists;
}

/** The spreadsheet of these products. */
export async function sheetFile(filters: BulkFilters): Promise<string> {
  const [rows, lists] = await Promise.all([allRows(filters), getLists()]);
  return writeCsv(sheet(rows, lists));
}

// Checking and saving ------------------------------------------------------------------------------------

/** What the owner wants to change: a spreadsheet, rows typed in the table, or one value for many products. */
export type Asked =
  | { kind: "import"; file: string; bytes: Uint8Array }
  | { kind: "bulk"; edits: Edit[] }
  | { kind: "set"; filters?: BulkFilters; sizes?: string[]; field: string; value: string };

const SHOWN = 100; // changes on one page of the preview
const LISTED = 500; // mistakes and warnings in the answer

export type Preview = {
  mark: string; // the changes in short: saving works only when they are still the same
  changes: number;
  products: number;
  counts: [string, number][]; // how often each field changes
  lines: Line[];
  page: number;
  pages: number;
  big: Line[];
  bigs: number;
  errors: Trouble[];
  wrong: number; // rows or products that are left alone
  warnings: Trouble[];
  warned: number;
  unused: string[];
  guessed: boolean;
};

async function look(asked: Asked): Promise<(Checked & { unused: string[]; guessed: boolean }) | { problem: string }> {
  let edits: Edit[];
  let unused: string[] = [];
  let guessed = false;
  if (asked.kind === "import") {
    if (asked.bytes.length > MAX_CSV) return { problem: "This file is larger than 4 MB. Split it into smaller files." };
    const file = decodeCsv(asked.bytes);
    if (!file) return { problem: "This is not a CSV file. In Excel, choose “Save as” and then “CSV UTF-8”. In Google Sheets, choose File, Download, CSV." };
    const read = readSheet(file.text);
    if ("problem" in read) return read;
    ({ edits, unused } = read);
    guessed = file.guessed;
  } else edits = asked.kind === "bulk" ? asked.edits : [];

  const [rows, lists] = await Promise.all([allRows(), getLists()]);
  if (asked.kind === "set") {
    if (!isBulkField(asked.field)) return { problem: "This page is out of date. Reload it." };
    const ids = new Set(asked.sizes);
    const chosen = asked.filters ? await allRows(asked.filters) : rows.filter((r) => ids.has(String(r.id)));
    const values = { [asked.field]: asked.value };
    edits = BULK[asked.field].kind === "size"
      ? chosen.map((r) => ({ row: 0, product: r.product_id, size: String(r.id), values }))
      : [...new Set(chosen.map((r) => r.product_id))].map((product) => ({ row: 0, product, size: null, values }));
  }
  return { ...check(edits, rows, lists, asked.kind === "bulk"), unused, guessed };
}
const markOf = (c: Checked) => createHash("sha256").update(JSON.stringify(c.items)).digest("hex");
const short = (l: Line): Line => ({ ...l, from: l.from.slice(0, 200), to: l.to.slice(0, 200) });

/** What would change. Saves nothing. */
export async function checkBulk(asked: Asked, page = 1): Promise<Preview | { problem: string }> {
  const found = await look(asked);
  if ("problem" in found) return found;
  const { items, lines, errors, warnings, unused, guessed } = found;
  const counts = new Map<string, number>();
  for (const l of lines) counts.set(l.field, (counts.get(l.field) ?? 0) + 1);
  const big = lines.filter((l) => l.big);
  const pages = Math.max(1, Math.ceil(lines.length / SHOWN));
  const at = Math.min(pages, Math.max(1, page));
  return {
    mark: markOf(found), changes: items.length, products: new Set(items.map((i) => i.p)).size, counts: [...counts],
    lines: lines.slice((at - 1) * SHOWN, at * SHOWN).map(short), page: at, pages,
    big: big.slice(0, LISTED), bigs: big.length,
    errors: errors.slice(0, LISTED), wrong: new Set(errors.map((e) => `${e.row}|${e.name}`)).size,
    warnings: warnings.slice(0, LISTED), warned: warnings.length, unused, guessed,
  };
}

/** Saves exactly what was shown, all of it or nothing. agreed: the owner ticked the box about large price changes. */
export async function saveBulk(asked: Asked, mark: string, agreed: boolean): Promise<{ id: number } | { problem: string }> {
  const found = await look(asked);
  if ("problem" in found) return found;
  if (!found.items.length) return { problem: "There is nothing to save." };
  if (markOf(found) !== mark) return { problem: "Something changed in the meantime. Nothing was saved. Check the changes again." };
  if (!agreed && found.lines.some((l) => l.big)) return { problem: `Some prices change by more than ${BIG_CHANGE * 100}%, or a sale price is that much below the normal price. Tick the box first.` };
  const { data, error } = await slowClient().rpc("save_changes", { the_kind: asked.kind === "import" ? "import" : "bulk", the_file: asked.kind === "import" ? asked.file : "", items: found.items });
  checked(error);
  return { id: Number(data) };
}

export async function undoChange(id: string): Promise<{ back: number; left: number }> {
  const { data, error } = await slowClient().rpc("undo_change", { the_change: Number(id) });
  checked(error);
  return data as { back: number; left: number };
}

// What happened ------------------------------------------------------------------------------------------

export type Change = { id: number; at: string; kind: "bulk" | "import"; file: string; products: number; items: number; undone_at: string | null };
const CHANGE = "id, at, kind, file, products, items, undone_at";

export async function getChanges(page: number, perPage: number): Promise<{ changes: Change[]; total: number }> {
  const { data, count, error, status } = await db().from("changes").select(CHANGE, { count: "exact" }).order("id", { ascending: false }).range((page - 1) * perPage, page * perPage - 1);
  if (status !== 416) checked(error);
  return { changes: (data ?? []) as Change[], total: count ?? 0 };
}

export type ChangeLine = Line & { undone: boolean | null };
/** One change with a page of what it changed. left: what an undo did not put back. */
export async function getChange(id: string, page: number, perPage: number, onlyLeft: boolean): Promise<{ change: Change; lines: ChangeLine[]; total: number; left: number } | undefined> {
  const items = () => db().from("change_items").select("product_id, name, size, field, old, new, undone", { count: "exact" }).eq("change_id", id);
  const [change, list, left, lists] = await Promise.all([
    db().from("changes").select(CHANGE).eq("id", id).maybeSingle(),
    (onlyLeft ? items().eq("undone", false) : items()).order("id").range((page - 1) * perPage, page * perPage - 1),
    db().from("change_items").select("id", { count: "exact", head: true }).eq("change_id", id).eq("undone", false),
    getLists(),
  ]);
  checked(change.error);
  if (list.status !== 416) checked(list.error);
  checked(left.error);
  if (!change.data) return undefined;
  const lines = (list.data ?? []).filter((i) => isBulkField(i.field)).map((i): ChangeLine => {
    const field = i.field as Parameters<typeof words>[0];
    return { product: i.product_id, name: i.name, size: i.size, field: BULK[field].label, from: words(field, i.old, lists), to: words(field, i.new, lists), big: false, undone: i.undone };
  });
  return { change: change.data as Change, lines, total: list.count ?? 0, left: left.count ?? 0 };
}

export type StockLine = { id: number; at: string; old: number | null; new: number | null; why: "panel" | "order" | "bulk" | "import" | "undo"; ref: number | null; size_id: number; ml: number; units: number; product: string; name: string };
/** Every change of a stock number, the newest first. size: only of this one. */
export async function getStockHistory(size: string, page: number, perPage: number): Promise<{ lines: StockLine[]; total: number }> {
  let r = db().from("stock_history").select("id, at, old, new, why, ref, size_id, sizes (ml, units, products (id, name))", { count: "exact" });
  if (size) r = r.eq("size_id", size);
  const { data, count, error, status } = await r.order("id", { ascending: false }).range((page - 1) * perPage, page * perPage - 1);
  if (status !== 416) checked(error);
  type Row = Omit<StockLine, "ml" | "units" | "product" | "name"> & { sizes: { ml: number; units: number; products: { id: string; name: string } } };
  return { lines: ((data ?? []) as unknown as Row[]).map(({ sizes: { ml, units, products }, ...l }) => ({ ...l, ml, units, product: products.id, name: products.name })), total: count ?? 0 };
}

export type MissingCounts = { products: number; sizes: number; missing: Partial<Record<Missing, { products: number; sizes: number }>> };
export async function getMissing(): Promise<MissingCounts> {
  const { data, error } = await db().rpc("missing_counts");
  checked(error);
  return data as MissingCounts;
}
