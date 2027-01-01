// Temporary storage in a Google Sheet. Server only: it signs requests with the service account key.
// Every write is one atomic batchUpdate of plain values (string, number, boolean), never formulas.
import { createSign } from "node:crypto";
import type { Catalog, CatalogList } from "./catalog.ts";
import { builtInProducts, type Product } from "./products.ts";
import { parseProduct } from "./validate.ts";

const PRODUCTS = "Products";
const SIZES = "Sizes";

// Sheet column -> value for a product.
const productColumns: Record<string, (p: Product) => string | number | boolean> = {
  id: (p) => p.id,
  slug: (p) => p.slug,
  name: (p) => p.name,
  family: (p) => p.family,
  tagline: (p) => p.line,
  description: (p) => p.description,
  top_notes: (p) => p.notes.top.join(", "),
  heart_notes: (p) => p.notes.heart.join(", "),
  base_notes: (p) => p.notes.base.join(", "),
  how_to_wear: (p) => p.howToWear,
  image: (p) => p.image,
  notes_image: (p) => p.notesImage,
  visible: (p) => p.visible,
  best_seller: (p) => p.bestSeller,
  own_photo: (p) => p.ownPhoto,
  added_order: (p) => p.addedOrder,
};
const sizeColumns = ["product_id", "ml", "price", "stock"];

type Value = string | number | boolean;
type Tab = { header: string[]; rows: Value[][] };

const cell = (v: Value) => ({
  userEnteredValue: typeof v === "number" ? { numberValue: v } : typeof v === "boolean" ? { boolValue: v } : { stringValue: v },
});

const toTab = (values: Value[][] = []): Tab => ({
  header: (values[0] ?? []).map((h) => String(h).trim().toLowerCase()),
  rows: values.slice(1),
});

const record = (tab: Tab, row: Value[]) => Object.fromEntries(tab.header.map((h, i) => [h, row[i] ?? ""]));
const isBlank = (row: Value[]) => row.every((v) => v === "" || v === undefined);

function settings() {
  const sheetId = process.env.GOOGLE_SHEET_ID;
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const key = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!sheetId || !email || !key) throw new Error("Google Sheet settings are missing from .env.local");
  return { sheetId, email, key };
}

export function sheetCatalog({ write = false, timeout = 10000 } = {}) {
  const scope = `https://www.googleapis.com/auth/spreadsheets${write ? "" : ".readonly"}`;
  let token: { value: string; until: number } | undefined;

  async function accessToken() {
    if (token && Date.now() < token.until) return token.value;
    const { email, key } = settings();
    const part = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const now = Math.floor(Date.now() / 1000);
    const body = `${part({ alg: "RS256", typ: "JWT" })}.${part({ iss: email, scope, aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 })}`;
    const assertion = `${body}.${createSign("RSA-SHA256").update(body).sign(key, "base64url")}`;
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
      cache: "no-store",
      signal: AbortSignal.timeout(timeout),
    });
    if (!res.ok) throw new Error(`Google sign-in failed (${res.status})`);
    const json = (await res.json()) as { access_token: string; expires_in: number };
    token = { value: json.access_token, until: Date.now() + (json.expires_in - 60) * 1000 };
    return token.value;
  }

  async function api<T>(path: string, body?: object): Promise<T> {
    const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(settings().sheetId)}${path}`, {
      method: body ? "POST" : "GET",
      headers: { authorization: `Bearer ${await accessToken()}`, "content-type": "application/json" },
      body: body && JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(timeout),
    });
    if (!res.ok) throw new Error(`Google Sheets request failed (${res.status})`);
    return (await res.json()) as T;
  }

  const tabIds = async () => {
    const { sheets } = await api<{ sheets: { properties: { sheetId: number; title: string } }[] }>("?fields=sheets.properties(sheetId,title)");
    return new Map(sheets.map((s) => [s.properties.title, s.properties.sheetId]));
  };

  async function readTabs() {
    const { valueRanges } = await api<{ valueRanges: { values?: Value[][] }[] }>(
      `/values:batchGet?ranges=${PRODUCTS}&ranges=${SIZES}&valueRenderOption=UNFORMATTED_VALUE`,
    );
    const products = toTab(valueRanges[0].values);
    const sizes = toTab(valueRanges[1].values);
    const missing = [
      ...Object.keys(productColumns).filter((c) => !products.header.includes(c)).map((c) => `${PRODUCTS}.${c}`),
      ...sizeColumns.filter((c) => !sizes.header.includes(c)).map((c) => `${SIZES}.${c}`),
    ];
    if (missing.length) throw new Error(`The Sheet is missing columns: ${missing.join(", ")}. Run "npm run seed".`);
    return { products, sizes };
  }

  function parse({ products, sizes }: { products: Tab; sizes: Tab }): CatalogList {
    const bySize = new Map<string, Record<string, Value>[]>();
    for (const row of sizes.rows) {
      const r = record(sizes, row);
      const id = String(r.product_id).trim();
      bySize.set(id, [...(bySize.get(id) ?? []), r]);
    }
    const out: CatalogList = { products: [], problems: [] };
    const ids = new Set<string>();
    products.rows.forEach((row, i) => {
      if (isBlank(row)) return;
      const r = record(products, row);
      const parsed = parseProduct({
        ...r,
        line: r.tagline,
        top: r.top_notes,
        heart: r.heart_notes,
        base: r.base_notes,
        howToWear: r.how_to_wear,
        notesImage: r.notes_image,
        bestSeller: r.best_seller,
        ownPhoto: r.own_photo,
        addedOrder: r.added_order,
        sizes: bySize.get(String(r.id).trim()) ?? [],
      });
      const where = `Products row ${i + 2}`;
      if (!parsed.ok) out.problems.push(`${where}: ${Object.values(parsed.errors).join(" ")}`);
      else if (ids.has(parsed.product.id) || ids.has(`slug:${parsed.product.slug}`)) out.problems.push(`${where}: repeats an id or slug.`);
      else {
        ids.add(parsed.product.id).add(`slug:${parsed.product.slug}`);
        out.products.push(parsed.product);
      }
    });
    return out;
  }

  /** Check a product once more before it is written. */
  const checked = (p: Product) => {
    const parsed = parseProduct({ ...p, ...p.notes });
    if (!parsed.ok) throw new Error(`Invalid product: ${Object.values(parsed.errors).join(" ")}`);
    return parsed.product;
  };

  const productRow = (header: string[], p: Product) => ({ values: header.map((h) => cell(productColumns[h]?.(p) ?? "")) });
  const sizeRows = (header: string[], p: Product) =>
    p.sizes.map((s) => {
      const v: Record<string, Value> = { product_id: p.id, ml: s.ml, price: s.price, stock: s.stock };
      return { values: header.map((h) => cell(v[h] ?? "")) };
    });

  /** Delete the rows of one product, from the bottom up so the numbers stay right. */
  const deletions = (tab: Tab, column: string, sheetId: number, id: string) =>
    tab.rows
      .map((row, i) => (String(record(tab, row)[column]).trim() === id ? i + 1 : 0))
      .filter(Boolean)
      .reverse()
      .map((start) => ({ deleteDimension: { range: { sheetId, dimension: "ROWS", startIndex: start, endIndex: start + 1 } } }));

  const rowOf = (tab: Tab, id: string) => {
    const i = tab.rows.findIndex((row) => String(record(tab, row).id).trim() === id);
    if (i < 0) throw new Error("This product is no longer in the Sheet.");
    return i + 1;
  };

  const batch = (requests: object[]) => api(":batchUpdate", { requests });

  // One write at a time, so two saves cannot move rows under each other.
  let queue: Promise<unknown> = Promise.resolve();
  const inTurn = <T>(job: () => Promise<T>) => {
    const next = queue.then(job, job);
    queue = next.catch(() => {});
    return next;
  };

  const catalog: Catalog & { seed(): Promise<string> } = {
    list: async () => parse(await readTabs()),

    create: (input) =>
      inTurn(async () => {
        const product = checked(input);
        const [tabs, ids] = await Promise.all([readTabs(), tabIds()]);
        const taken = tabs.products.rows.some((row) => {
          const r = record(tabs.products, row);
          return String(r.id).trim() === product.id || String(r.slug).trim() === product.slug;
        });
        if (taken) throw new Error("A product with this name already exists.");
        await batch([
          // Clear any size rows left behind under the same id.
          ...deletions(tabs.sizes, "product_id", ids.get(SIZES)!, product.id),
          { appendCells: { sheetId: ids.get(PRODUCTS), rows: [productRow(tabs.products.header, product)], fields: "userEnteredValue" } },
          { appendCells: { sheetId: ids.get(SIZES), rows: sizeRows(tabs.sizes.header, product), fields: "userEnteredValue" } },
        ]);
      }),

    update: (input) =>
      inTurn(async () => {
        const product = checked(input);
        const [tabs, ids] = await Promise.all([readTabs(), tabIds()]);
        const row = rowOf(tabs.products, product.id);
        await batch([
          // Only our own columns are written, so any column you add yourself is kept.
          ...tabs.products.header.flatMap((h, col) =>
            productColumns[h]
              ? [{ updateCells: { start: { sheetId: ids.get(PRODUCTS), rowIndex: row, columnIndex: col }, rows: [{ values: [cell(productColumns[h](product))] }], fields: "userEnteredValue" } }]
              : [],
          ),
          ...deletions(tabs.sizes, "product_id", ids.get(SIZES)!, product.id),
          { appendCells: { sheetId: ids.get(SIZES), rows: sizeRows(tabs.sizes.header, product), fields: "userEnteredValue" } },
        ]);
      }),

    setVisible: (id, visible) =>
      inTurn(async () => {
        const [tabs, ids] = await Promise.all([readTabs(), tabIds()]);
        const columnIndex = tabs.products.header.indexOf("visible");
        await batch([{ updateCells: { start: { sheetId: ids.get(PRODUCTS), rowIndex: rowOf(tabs.products, id), columnIndex }, rows: [{ values: [cell(visible)] }], fields: "userEnteredValue" } }]);
      }),

    remove: (id) =>
      inTurn(async () => {
        const [tabs, ids] = await Promise.all([readTabs(), tabIds()]);
        rowOf(tabs.products, id);
        await batch([...deletions(tabs.products, "id", ids.get(PRODUCTS)!, id), ...deletions(tabs.sizes, "product_id", ids.get(SIZES)!, id)]);
      }),

    // Creates the tabs and fills them from the built-in data. Never changes a row that has data.
    seed: () =>
      inTurn(async () => {
        let ids = await tabIds();
        const add = [PRODUCTS, SIZES].filter((t) => !ids.has(t));
        if (add.length) {
          await batch(add.map((title) => ({ addSheet: { properties: { title, gridProperties: { frozenRowCount: 1 } } } })));
          ids = await tabIds();
        }
        const { valueRanges } = await api<{ valueRanges: { values?: Value[][] }[] }>(
          `/values:batchGet?ranges=${PRODUCTS}&ranges=${SIZES}&valueRenderOption=UNFORMATTED_VALUE`,
        );
        const products = toTab(valueRanges[0].values);
        const sizes = toTab(valueRanges[1].values);
        if (products.rows.some((r) => !isBlank(r)) || sizes.rows.some((r) => !isBlank(r))) return "The Sheet already has data. Nothing was changed.";

        const requests: object[] = [];
        const headers: Record<string, string[]> = { [PRODUCTS]: products.header, [SIZES]: sizes.header };
        const wanted: Record<string, string[]> = { [PRODUCTS]: Object.keys(productColumns), [SIZES]: sizeColumns };
        for (const title of [PRODUCTS, SIZES]) {
          if (headers[title].some(Boolean)) continue;
          headers[title] = wanted[title];
          requests.push({ updateCells: { start: { sheetId: ids.get(title), rowIndex: 0, columnIndex: 0 }, rows: [{ values: wanted[title].map(cell) }], fields: "userEnteredValue" } });
        }
        requests.push(
          { appendCells: { sheetId: ids.get(PRODUCTS), rows: builtInProducts.map((p) => productRow(headers[PRODUCTS], p)), fields: "userEnteredValue" } },
          { appendCells: { sheetId: ids.get(SIZES), rows: builtInProducts.flatMap((p) => sizeRows(headers[SIZES], p)), fields: "userEnteredValue" } },
        );
        await batch(requests);
        return `Added ${builtInProducts.length} products to the Sheet.`;
      }),
  };
  return catalog;
}
