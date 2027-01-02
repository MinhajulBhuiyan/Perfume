// The panel's editable lists. One description per list: the same screen shows, adds and edits them all.
import { parseRich, type RichDoc } from "./rich.ts";

type Kind = "text" | "area" | "number" | "choice" | "picture" | "check" | "rich";
export type Field = {
  key: string; // the column
  label: string;
  kind: Kind;
  hint?: string;
  required?: boolean;
  max?: number; // letters, or the highest number
  min?: number;
  from?: "brand_types" | "cities" | "countries" | "families"; // for a choice: the table with the choices
  suggest?: "regions" | "continents"; // for text: names that are already there
  start?: string; // what a new item begins with; a tick is "yes"
  late?: boolean; // the database may not have it yet (0013): then the form leaves it out
};
export type ListInfo = { title: string; one: string; fields: Field[]; about?: { label: string; select: string } };

// The store skips a product with a longer brand (80), family (60) or note (40): see validate.ts.
const name = (max = 120): Field => ({ key: "name", label: "Name", kind: "text", required: true, max });
const description: Field = { key: "description", label: "Description", kind: "area", max: 5000 };
const position: Field = { key: "position", label: "Order", kind: "number", hint: "1 is first; empty puts it last", min: 0, max: 9999 };
const active = (hint: string): Field => ({ key: "active", label: "Active", kind: "check", hint, start: "yes" });

export const LISTS = {
  brands: {
    title: "Brands",
    one: "brand",
    about: { label: "Country", select: "about:countries!country_id(name)" },
    fields: [
      name(80),
      active("when off, the brand and its products are hidden from the shop"),
      { key: "featured", label: "Featured", kind: "check", hint: "comes first on the home page and the Brands page" },
      { key: "logo", label: "Logo", kind: "picture" },
      { key: "cover_image", label: "Cover picture", kind: "picture", hint: "wide, at the top of the brand's page" },
      { key: "country_id", label: "Country", kind: "choice", from: "countries" },
      { key: "city_id", label: "City", kind: "choice", from: "cities", hint: "choose the country first" },
      { key: "brand_type_id", label: "Brand type", kind: "choice", from: "brand_types" },
      description,
      { key: "history", label: "History", kind: "rich", max: 10000 },
      { key: "heritage", label: "Heritage", kind: "rich", max: 10000 },
      { key: "founded_year", label: "Year founded", kind: "number", min: 1000, max: 2100 },
      { key: "website", label: "Website", kind: "text", hint: "starts with https://", max: 300 },
      { key: "seo_title", label: "Title in Google", kind: "text", hint: "empty: made from the name", max: 120, late: true },
      { key: "meta_description", label: "Description in Google", kind: "area", hint: "empty: made from the description, or from the perfumes", max: 320, late: true },
    ],
  },
  regions: {
    title: "Regions",
    one: "region",
    about: { label: "Continent", select: "about:continents!continent_id(name)" },
    fields: [
      name(),
      { key: "continent", label: "Continent", kind: "text", required: true, suggest: "continents", hint: "choose one or type a new one", max: 120 },
      active("when off, its name and filter are hidden; the products stay"),
      { key: "image", label: "Picture", kind: "picture" },
      { key: "description", label: "Geographical description", kind: "area", max: 5000 },
      { key: "cultural_description", label: "Cultural description", kind: "area", max: 5000 },
    ],
  },
  countries: {
    title: "Countries",
    one: "country",
    about: { label: "Region", select: "about:regions!region_id(name)" },
    fields: [
      name(),
      { key: "code", label: "Code", kind: "text", hint: "two letters, such as AE", max: 2 },
      { key: "region", label: "Region", kind: "text", required: true, suggest: "regions", hint: "choose one or type a new one", max: 120 },
      { key: "continent", label: "Continent of the new region", kind: "text", suggest: "continents", max: 120 },
      active("when off, its name and filter are hidden; the products stay"),
      description,
    ],
  },
  cities: {
    title: "Cities",
    one: "city",
    about: { label: "Country", select: "about:countries!country_id(name)" },
    fields: [name(), { key: "country_id", label: "Country", kind: "choice", from: "countries", required: true }, active("when off, its name is hidden; the products stay"), description],
  },
  families: {
    title: "Fragrance families",
    one: "family",
    about: { label: "Parent family", select: "about:families!parent_id(name)" },
    fields: [name(60), { key: "parent_id", label: "Parent family", kind: "choice", from: "families", hint: "only for a smaller group inside another family" }, position, description],
  },
  notes: { title: "Notes", one: "note", fields: [name(40), description] },
  product_types: { title: "Product types", one: "product type", fields: [name(), position] },
  collections: { title: "Collections", one: "collection", fields: [name(), position, description, { key: "image", label: "Picture", kind: "picture" }] },
} satisfies Record<string, ListInfo>;

export type ListName = keyof typeof LISTS;
export const isList = (v: unknown): v is ListName => typeof v === "string" && Object.hasOwn(LISTS, v);
export const listInfo = (list: ListName): ListInfo => LISTS[list];
export const hasState = (list: ListName) => listInfo(list).fields.some((f) => f.key === "active");
export const hasOrder = (list: ListName) => listInfo(list).fields.includes(position);

export type Values = Record<string, string>; // what the form holds, by column
export type Errors = Record<string, string>;
export type Choice = { id: string; name: string; country?: string; region?: string };
export type Choices = Record<string, Choice[]>; // by column
export type Usage = { what: string; count: number }[];
export type Item = { id: string; name: string; about: string; usage: Usage; marks: string[] };

const many: Record<string, string> = { product: "products", brand: "brands", country: "countries", city: "cities", family: "families" };
/** "20 products", or "1 brand and 2 cities". Empty when nothing uses it. */
export const usageText = (usage: Usage) => usage.map((u) => `${u.count} ${u.count === 1 ? u.what : many[u.what]}`).join(" and ");

type Row = Record<string, string | number | boolean | null | Record<string, RichDoc>>;

/** Checks what was typed. Gives the columns to store, or an error for each wrong field. */
export function parseItem(list: ListName, input: Record<string, unknown>): { ok: true; row: Row } | { ok: false; errors: Errors } {
  const row: Row = {};
  const rich: Record<string, RichDoc> = {};
  const errors: Errors = {};
  for (const f of listInfo(list).fields) {
    const raw = typeof input[f.key] === "string" ? (input[f.key] as string) : "";
    if (f.kind === "check") {
      row[f.key] = raw === "yes";
      continue;
    }
    if (f.kind === "rich") {
      try {
        const { plain, doc } = parseRich(raw, f.max!);
        row[f.key] = plain;
        if (doc) rich[f.key] = doc;
        row.rich = rich;
      } catch (message) {
        if (typeof message !== "string") throw message;
        errors[f.key] = message;
      }
      continue;
    }
    // A longer text may have line breaks; everything else is one line.
    const value = f.kind === "area" ? raw.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim() : raw.replace(/[\u0000-\u001f\u007f\s]+/g, " ").trim();
    if (!value && f.required) errors[f.key] = `${f.label} is needed.`;
    if (f.kind === "number" || f.kind === "choice") {
      row[f.key] = value ? Number(value) : null;
      if (!value) continue;
      if (f.kind === "choice" && !/^\d{1,15}$/.test(value)) errors[f.key] = "Choose one from the list.";
      if (f.kind === "number" && (!/^\d+$/.test(value) || Number(value) < f.min! || Number(value) > f.max!)) errors[f.key] = `Enter a whole number from ${f.min} to ${f.max}.`;
      continue;
    }
    row[f.key] = value;
    if (f.max && value.length > f.max) errors[f.key] = `${f.label} can have at most ${f.max} letters.`;
    if (f.kind === "picture" && value && !/^https:\/\/[^\s"'<>]+$/.test(value)) errors[f.key] = "Upload a picture, or paste a link that starts with https://.";
  }
  if (typeof row.code === "string") {
    row.code = row.code.toUpperCase();
    if (row.code && !/^[A-Z]{2}$/.test(row.code)) errors.code = "Use two letters, such as AE.";
  }
  if (typeof row.website === "string" && row.website && !/^https?:\/\/[^\s.]+\.[^\s]+$/.test(row.website)) errors.website = "Enter a full link that starts with https://.";
  if (list === "notes" && String(row.name).includes(",")) errors.name = "A note cannot have a comma.";
  if (row.city_id && !row.country_id) errors.city_id = "Choose the country first.";
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, row };
}
