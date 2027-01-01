// Every field of the panel's product form, and the rules for it. The form is drawn from this list.
// The limits must not be wider than those in validate.ts: the store skips a product that breaks them.

export const TABS = {
  basic: "Basic details",
  sizes: "Sizes and prices",
  fragrance: "Notes and fragrance",
  origin: "Origin and story",
  pictures: "Pictures",
  visibility: "Visibility",
} as const;
export type Tab = keyof typeof TABS;

/** The lists in the database that a field can offer. */
export type Source = "brands" | "product_types" | "collections" | "categories" | "families" | "concentrations" | "longevities" | "seasons" | "occasions" | "markets" | "countries" | "cities" | "notes";
export type Option = { id: string; name: string; country?: string };
export type Options = Record<Source, Option[]>;

type Kind =
  | "text" | "area" | "lines" | "date" | "check" | "yesno" | "picture" | "pictures" | "notes" | "link"
  | "choice" // one item of a list
  | "many" // any number of items of a list
  | "pick" // one of a few fixed words
  | "whole" | "money";

export type ProductField = {
  key: string; // the column, or for "many" the link table
  label: string;
  kind: Kind;
  hint?: string;
  required?: boolean;
  max?: number; // letters, items or the highest number
  min?: number;
  from?: Source;
  within?: string; // for a city: the field that holds its country
  words?: string[];
  later?: boolean; // the shop does not use it yet: the form says so. To be removed in part 1D.
};
type Section = { title: string; fields: ProductField[] };

const later = true;
const LONG = 5000;

export const SECTIONS: Record<Exclude<Tab, "sizes">, Section[]> = {
  basic: [
    {
      title: "Product",
      fields: [
        { key: "name", label: "Name", kind: "text", required: true, max: 150 },
        { key: "brand_id", label: "Brand", kind: "choice", from: "brands" },
        { key: "type_id", label: "Product type", kind: "choice", from: "product_types", later },
        { key: "categories", label: "Categories", kind: "many", from: "categories" },
        { key: "collections", label: "Collections", kind: "many", from: "collections", later },
      ],
    },
    {
      title: "Text",
      fields: [
        { key: "tagline", label: "Tagline", kind: "text", max: 100 },
        { key: "description", label: "Description", kind: "area", max: 2000 },
        { key: "highlights", label: "Highlights", kind: "lines", hint: "one on each line", max: 10, later },
        { key: "how_to_wear", label: "How to wear it", kind: "area", max: 400 },
      ],
    },
    {
      title: "Codes",
      fields: [
        { key: "sku", label: "SKU of the product", kind: "text", hint: "each size has its own too", max: 60, later },
        { key: "barcode", label: "Barcode of the product", kind: "text", max: 60, later },
      ],
    },
  ],
  fragrance: [
    {
      title: "Notes",
      fields: [
        { key: "top_notes", label: "Top notes", kind: "notes", from: "notes", max: 8 },
        { key: "heart_notes", label: "Heart notes", kind: "notes", from: "notes", max: 8 },
        { key: "base_notes", label: "Base notes", kind: "notes", from: "notes", max: 8 },
      ],
    },
    {
      title: "Scent",
      fields: [
        { key: "main_family_id", label: "Main family", kind: "choice", from: "families" },
        { key: "second_family_id", label: "Second family", kind: "choice", from: "families" },
        { key: "scent_profile", label: "Scent profile", kind: "text", max: 200, later },
        { key: "character", label: "Character", kind: "text", max: 200, later },
        { key: "dominant_scent", label: "Dominant scent", kind: "text", max: 200, later },
        { key: "intensity", label: "Intensity", kind: "text", max: 100, later },
        { key: "warm_fresh", label: "Warm or fresh", kind: "pick", words: ["warm", "fresh", "both"], later },
        { key: "sweet_dry", label: "Sweet or dry", kind: "pick", words: ["sweet", "dry", "both"], later },
        { key: "light_heavy", label: "Light or heavy", kind: "pick", words: ["light", "heavy", "both"], later },
        { key: "day_night", label: "Day or night", kind: "pick", words: ["day", "night", "both"], later },
        { key: "seasons", label: "Seasons", kind: "many", from: "seasons", later },
        { key: "occasions", label: "Occasions", kind: "many", from: "occasions", later },
      ],
    },
    {
      title: "Specifications",
      fields: [
        { key: "concentration_id", label: "Concentration", kind: "choice", from: "concentrations", later },
        { key: "longevity_id", label: "How long it lasts", kind: "choice", from: "longevities", later },
        { key: "strength", label: "Strength", kind: "text", max: 100, later },
        { key: "sillage", label: "Sillage", kind: "text", hint: "the trail it leaves", max: 100, later },
        { key: "projection", label: "Projection", kind: "text", hint: "how far it reaches", max: 100, later },
        { key: "alcohol_content", label: "Alcohol content", kind: "text", max: 100, later },
        { key: "alcohol_free", label: "Alcohol free", kind: "yesno", later },
        { key: "natural_synthetic", label: "Natural or synthetic", kind: "pick", words: ["natural", "synthetic", "mixed"], later },
        { key: "ingredients", label: "Ingredients", kind: "area", max: LONG, later },
        { key: "packaging", label: "Packaging", kind: "text", max: 300, later },
        { key: "batch_info", label: "Batch information", kind: "text", max: 300, later },
      ],
    },
  ],
  origin: [
    {
      title: "Origin",
      fields: [
        { key: "origin_country_id", label: "Country of origin", kind: "choice", from: "countries", later },
        { key: "origin_city_id", label: "City of origin", kind: "choice", from: "cities", within: "origin_country_id", hint: "choose the country first", later },
        { key: "made_in_country_id", label: "Made in: country", kind: "choice", from: "countries", later },
        { key: "made_in_city_id", label: "Made in: city", kind: "choice", from: "cities", within: "made_in_country_id", hint: "choose the country first", later },
        { key: "style", label: "Style", kind: "pick", words: ["traditional", "modern"], later },
        { key: "origin_story", label: "Origin story", kind: "area", max: LONG, later },
        { key: "regional_characteristics", label: "What is typical of the region", kind: "area", max: LONG, later },
        { key: "heritage", label: "Heritage", kind: "area", max: LONG, later },
        { key: "cultural_background", label: "Cultural background", kind: "area", max: LONG, later },
      ],
    },
    {
      title: "Story",
      fields: [
        { key: "story", label: "Story", kind: "area", max: LONG, later },
        { key: "inspiration", label: "Inspiration", kind: "area", max: LONG, later },
        { key: "scent_journey", label: "Scent journey", kind: "area", max: LONG, later },
        { key: "why_special", label: "Why it is special", kind: "area", max: LONG, later },
        { key: "pairings", label: "What it goes well with", kind: "area", max: LONG, later },
      ],
    },
  ],
  pictures: [
    {
      title: "Pictures",
      fields: [
        { key: "image", label: "Main picture", kind: "picture", required: true },
        { key: "photos", label: "Extra pictures", kind: "pictures", max: 12 },
        { key: "notes_image", label: "Ingredient picture", kind: "picture" },
        { key: "story_images", label: "Story pictures", kind: "pictures", max: 12, later },
        { key: "video_url", label: "Video link", kind: "link", hint: "starts with https://", later },
      ],
    },
  ],
  visibility: [
    {
      title: "In the shop",
      fields: [
        { key: "visible", label: "Visible in the shop", kind: "check" },
        { key: "publish_at", label: "Show from", kind: "date", hint: "UK time; empty: straight away. It must be visible too" },
        { key: "best_seller", label: "Best seller (listed first in the shop)", kind: "check" },
        { key: "featured", label: "Featured", kind: "check", later },
        { key: "new_arrival", label: "New arrival", kind: "check", later },
        { key: "popular", label: "Popular", kind: "check", later },
        { key: "recommended", label: "Recommended", kind: "check", later },
        { key: "markets", label: "Sold in", kind: "many", from: "markets", hint: "none ticked: everywhere", later },
      ],
    },
    {
      title: "Google and social media",
      fields: [
        { key: "seo_title", label: "Title in Google", kind: "text", max: 120, later },
        { key: "meta_description", label: "Description in Google", kind: "area", max: 320, later },
        { key: "keywords", label: "Keywords", kind: "text", max: 300, later },
        { key: "canonical_url", label: "Main link of this page", kind: "link", hint: "only when the same page has another address", later },
        { key: "social_image", label: "Picture for social media", kind: "picture", later },
      ],
    },
  ],
};

export const SIZE_FIELDS: ProductField[] = [
  { key: "ml", label: "Size (ml)", kind: "whole", required: true, min: 1, max: 1000 },
  { key: "units", label: "Bottles in pack", kind: "whole", required: true, min: 1, max: 1000 },
  { key: "price", label: "Price (£)", kind: "money", required: true, max: 10000 },
  { key: "stock", label: "Stock", kind: "whole", hint: "empty: in stock", min: 0, max: 100000 },
  { key: "sale_price", label: "Sale price (£)", kind: "money", max: 10000, later },
  { key: "low_stock_limit", label: "Low-stock limit", kind: "whole", hint: "empty: warns below 5", min: 0, max: 100000 },
  { key: "sku", label: "SKU", kind: "text", max: 60, later },
  { key: "barcode", label: "Barcode", kind: "text", max: 60, later },
  { key: "weight_g", label: "Weight (g)", kind: "whole", min: 1, max: 100000, later },
  { key: "tax_setting", label: "Tax", kind: "text", max: 60, later },
  { key: "active", label: "This size can be bought", kind: "check", later },
  { key: "backorder", label: "Can be ordered when out of stock", kind: "check", later },
  { key: "discontinued", label: "Discontinued", kind: "check", later },
  { key: "image", label: "Picture of this size", kind: "picture", later },
];
/** Never readable by the public, now or later. */
export const PRIVATE_FIELDS: ProductField[] = [
  { key: "cost_price", label: "Cost price (£)", kind: "money", min: 0, max: 10000 },
  { key: "supplier", label: "Supplier", kind: "text", max: 200 },
  { key: "purchase_info", label: "Purchase details", kind: "area", max: 2000 },
];
const ALL_SIZE_FIELDS = [...SIZE_FIELDS, ...PRIVATE_FIELDS];
export const MAX_SIZES = 6;

const TAB_FIELDS = Object.entries(SECTIONS).map(([tab, sections]) => [tab as Tab, sections.flatMap((s) => s.fields)] as const);
export const PRODUCT_FIELDS = TAB_FIELDS.flatMap(([, fields]) => fields);

/** The tab where an error belongs. The key of a size's error is "size0.price". */
export const tabOf = (key: string): Tab | undefined => (key.startsWith("size") ? "sizes" : TAB_FIELDS.find(([, fields]) => fields.some((f) => f.key === key))?.[0]);

export type Value = string | boolean | string[];
export type Values = Record<string, Value>; // what the form holds
export type SizeValues = { id: string | null; values: Values }; // id null: a new size
export type ProductValues = { slug: string; values: Values; sizes: (SizeValues & { reserved: number })[] };
/** Only what was changed. Sizes are all listed, in the form's order, each with its changes. */
export type ProductChanges = { values: Values; sizes: SizeValues[]; removed: string[] };
export type Errors = Record<string, string>;

const isList = (f: ProductField) => ["many", "notes", "pictures"].includes(f.kind);
const toValue = (f: ProductField, v: unknown): Value => {
  if (isList(f)) return Array.isArray(v) ? v.map(String) : [];
  if (f.kind === "check") return v === true;
  if (f.kind === "lines") return Array.isArray(v) ? v.join("\n") : "";
  if (f.kind === "yesno") return v === true ? "yes" : v === false ? "no" : "";
  return v === null || v === undefined ? "" : String(v);
};
const valuesOf = (fields: ProductField[], row: Record<string, unknown>): Values => Object.fromEntries(fields.map((f) => [f.key, toValue(f, row[f.key])]));

export const readProduct = (row: Record<string, unknown>): ProductValues => ({
  slug: String(row.slug),
  values: valuesOf(PRODUCT_FIELDS, row),
  sizes: (row.sizes as Record<string, unknown>[]).map((s) => ({ id: String(s.id), values: valuesOf(ALL_SIZE_FIELDS, s), reserved: Number(s.reserved) })),
});
export const emptyProduct = (): Values => valuesOf(PRODUCT_FIELDS, { visible: true });
export const emptySize = (): Values => valuesOf(ALL_SIZE_FIELDS, { units: 1, active: true });

export const same = (a: Value | undefined, b: Value | undefined) => JSON.stringify(a) === JSON.stringify(b);
/** The values that are different from what they were. */
export const changesOf = (now: Values, before: Values): Values => Object.fromEntries(Object.entries(now).filter(([k, v]) => !same(v, before[k])));

const isLink = (v: string) => v.length <= 500 && /^https:\/\/[^\s"'<>]+$/.test(v) && URL.canParse(v);

/** Checks one value and gives what the database stores. Throws the message for the form. */
function parseField(f: ProductField, v: unknown): unknown {
  if (f.kind === "check") return v === true;
  if (isList(f)) {
    const items = [...new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x !== "") : [])];
    if (f.max && items.length > f.max) throw `At most ${f.max} here.`;
    if (f.kind === "many" && !items.every((x) => /^\d{1,15}$/.test(x))) throw "Choose from the list.";
    if (f.kind === "pictures" && !items.every(isLink)) throw "Each picture needs a link that starts with https://.";
    return f.kind === "many" ? items.map(Number) : items;
  }
  const raw = typeof v === "string" ? v : "";
  const text = ["area", "lines"].includes(f.kind)
    ? raw.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim()
    : raw.replace(/[\u0000-\u001f\u007f\s]+/g, " ").trim();
  if (!text && f.required) throw f.kind === "picture" ? "Upload a picture, or paste a link that starts with https://." : `${f.label.replace(/ \(.*/, "")} cannot be empty.`;

  switch (f.kind) {
    case "lines": {
      const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
      if (lines.length > f.max! || lines.some((l) => l.length > 200)) throw `At most ${f.max} lines of 200 letters.`;
      return lines;
    }
    case "yesno":
      return text === "yes" ? true : text === "no" ? false : null;
    case "pick":
      if (text && !f.words!.includes(text)) throw "Choose from the list.";
      return text;
    case "choice":
      if (text && !/^\d{1,15}$/.test(text)) throw "Choose from the list.";
      return text ? Number(text) : null;
    case "date":
      if (text && (!/^20\d\d-\d\d-\d\dT\d\d:\d\d$/.test(text) || Number.isNaN(Date.parse(`${text}Z`)))) throw "Enter a full date and time.";
      return text || null;
    case "whole":
    case "money": {
      if (!text) return null;
      if (/^[-−]/.test(text)) throw `${f.label.replace(/ \(.*/, "")} cannot be negative.`;
      if (f.kind === "whole" && (!/^\d+$/.test(text) || Number(text) < f.min! || Number(text) > f.max!)) throw `Enter a whole number from ${f.min} to ${f.max}.`;
      if (f.kind === "money" && !/^\d+(\.\d{1,2})?$/.test(text)) throw "Enter an amount in pounds, such as 12.50.";
      if (f.kind === "money" && (Number(text) > f.max! || (Number(text) === 0 && f.min !== 0))) throw `Enter an amount above 0, up to ${f.max}.`;
      return Number(text);
    }
    case "picture":
    case "link":
      if (text && !isLink(text)) throw f.kind === "picture" ? "Upload a picture, or paste a link that starts with https://." : "Enter a full link that starts with https://.";
      return text;
    default:
      if (f.max && text.length > f.max) throw `At most ${f.max} letters. This has ${text.length}.`;
      return text;
  }
}

function parseAll(fields: ProductField[], values: Values, errors: Errors, prefix = "") {
  const row: Record<string, unknown> = {};
  for (const f of fields) {
    try {
      row[f.key] = parseField(f, values[f.key]);
    } catch (message) {
      if (typeof message !== "string") throw message;
      errors[prefix + f.key] = message;
    }
  }
  return row;
}

/** Checks the whole form. Gives the values to store, or a message for each wrong field. */
export function parseProductForm(values: Values, sizes: Values[]) {
  const errors: Errors = {};
  const row = parseAll(PRODUCT_FIELDS, values, errors);
  if (row.second_family_id && row.second_family_id === row.main_family_id) errors.second_family_id = "Choose another family, or none.";
  if (row.second_family_id && !row.main_family_id) errors.main_family_id = "Choose the main family first.";
  for (const f of PRODUCT_FIELDS) if (f.within && row[f.key] && !row[f.within]) errors[f.key] = "Choose the country first.";

  const sizeRows = sizes.map((s, i) => {
    const r = parseAll(ALL_SIZE_FIELDS, s, errors, `size${i}.`);
    if (r.sale_price && r.price && Number(r.sale_price) >= Number(r.price)) errors[`size${i}.sale_price`] = "The sale price must be lower than the price.";
    return r;
  });
  sizeRows.forEach((r, i) => {
    if (r.ml && sizeRows.findIndex((o) => o.ml === r.ml && o.units === r.units) < i) errors[`size${i}.ml`] = "This size is already listed above.";
    if (r.sku && sizeRows.findIndex((o) => o.sku === r.sku) < i) errors[`size${i}.sku`] = "This SKU is already used above.";
  });
  if (sizes.length < 1 || sizes.length > MAX_SIZES) errors.sizes = `A product needs between 1 and ${MAX_SIZES} sizes.`;
  return { errors, row, sizeRows };
}

/** Stock as it is typed: empty means in stock, not counted. Throws the message to show. */
export const parseStock = (text: string) => parseField(SIZE_FIELDS.find((f) => f.key === "stock")!, text) as number | null;

export type StockRow = {
  id: string;
  productId: string;
  name: string;
  brand: string;
  image: string;
  visible: boolean;
  ml: number;
  units: number;
  sku: string;
  stock: number | null;
  reserved: number;
  discontinued: boolean;
  level: "in" | "low" | "out";
};
