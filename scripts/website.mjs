// Reads the website files saved in "Shared Folder" (ignored by Git), and what can be learned from their text.
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const folder = fileURLToPath(new URL("../Shared Folder", import.meta.url));
export const websiteProducts = () =>
  readdirSync(folder)
    .filter((f) => /^musk-aroma-.*\.json$/.test(f))
    .flatMap((f) => JSON.parse(readFileSync(`${folder}/${f}`, "utf8")).products);

/** Bottle size and bottles per pack, read from the product's or option's name. */
export function sizeOf(title, option) {
  const text = /\d\s?ml/i.test(option) ? `${option} | ${title}` : title;
  let m;
  if ((m = text.match(/(\d+)\s?[×x]\s?(\d+)\s?ml/i))) return { units: +m[1], ml: +m[2] };
  if ((m = text.match(/(\d+)\s?ml\s?[×x]\s?(\d+)/i))) return { ml: +m[1], units: +m[2] };
  if ((m = text.match(/(\d+)\s?ml/i))) return { ml: +m[1], units: +(text.match(/box of (\d+)/i)?.[1] ?? 1) };
  return null;
}

// The other shop's name, its trade wording and its promises. Whole sentences first, then parts of sentences.
const sentences = [
  /^Available .*\b(from|by) Musk Aroma\.?$/i,
  /is part of the Musk Aroma retail perfume range/i,
  /contact Musk Aroma|larger retail orders/i,
  /room-fragrance range/i,
  /^One basket quantity is one full dozen/i,
  /^Select the number of bottles required/i,
  /^Please use the item number/i,
  /^Orders are subject to|^Ordering: |^Prices include VAT|^Delivery options and charges|^Dispatch( time|:)/i,
];
const parts = [
  [/\s*Free UK standard delivery\.?/gi, ""],
  [/\s+(is )?(available )?in the Musk Aroma( \w+)* range/gi, ""],
  [/\s+is part of the Musk Aroma( \w+)* range/gi, ""],
  [/\s+is listed in an? \d+ml format for Musk Aroma customers/gi, ""],
  [/\s+(is )?available from Musk Aroma/gi, ""],
  [/\s+for retail (customers|buyers|orders)/gi, ""],
  [/\bsupplied for retail in\b/gi, "supplied in"],
  [/\bRetail (?=box of)/g, "#"], // "Retail box of 12" becomes "Box of 12"
  [/\bretail (?=pack\b|box\b)/gi, ""],
  [/\s*\(1 dozen\)/gi, ""],
  [/\bfull dozen \(12 bottles\)/gi, "full pack of 12 bottles"],
  [/\b(complete|full) dozen\b/gi, "$1 pack of 12"],
  [/#(\w)/g, (_, c) => c.toUpperCase()],
  // Lists of facts that had lost their line breaks.
  [/Sales unit: one bottle; the displayed price is per bottle\.?/gi, ""],
  [/\s*Availability: Stock available; physical stock confirmed on [^.]+\.?/gi, ""],
  [/^Listed brand:/i, "Brand:"],
  [/([^.\s])\s+(?=(Bottle size|Size|Product|Pack quantity|Concentration): |Ordering a quantity)/g, "$1. "],
];

/** The description without the website's own name, trade wording and promises. The facts stay as they were written. */
export const ownText = (text) => {
  const kept = text.split(/(?<=[.!?])\s+/).filter((s) => !sentences.some((r) => r.test(s)));
  const out = parts.reduce((t, [find, put]) => t.replace(find, put), kept.join(" ")).replace(/\s+/g, " ").trim();
  return out && !/[.!?]$/.test(out) ? `${out}.` : out;
};

const names = (text) =>
  text
    .split(/,|\band\b/)
    .map((n) => n.trim().replace(/\.$/, ""))
    .filter(Boolean)
    // "CARAMEL" and "Pink Pepper" become "Caramel" and "Pink pepper", so one note is not listed twice.
    .map((n) => n[0].toUpperCase() + n.slice(1).replace(/\p{L}+/gu, (w) => (/^(Turkish|Bulgarian|Siberian|Oud|Smith|Laos|Arabica|Bourbon)$/.test(w) ? w : w.toLowerCase())));

/** Top, heart and base notes, only where the text names all three. Nothing is guessed. */
export function notesIn(text) {
  const m =
    text.match(/opening notes of ([^.;]+?),? heart notes of ([^.;]+?),? and base notes of ([^.;]+)/i) ??
    text.match(/profile opens with ([^.;]+?),? moves into ([^.;]+?),? and settles on ([^.;]+)/i) ??
    text.match(/notes: opening ([^.;]+); heart ([^.;]+); base ([^.;]+)/i) ??
    text.match(/lists ([^.;]+?) top notes; ([^.;]+?) middle notes; and ([^.;]+?) base notes/i);
  if (!m) return null;
  const [top, heart, base] = m.slice(1, 4).map(names);
  return { top, heart, base };
}

/** Only where the website names a type that is in our list. "Perfume" says too little. */
export const typeOf = (p) => ["Eau de Parfum", "Perfume Oil", "Air Freshener"].find((t) => t === p.product_type) ?? null;

const familyNames = ["Oud", "Woody", "Oriental", "Amber", "Floral", "Fresh", "Citrus", "Fruity", "Gourmand", "Aromatic", "Leather", "Musky", "Spicy", "Aquatic", "Green", "Powdery", "Smoky"];
/** The families a description states outright, as in "is a fresh aquatic fragrance", in that order. */
export function familiesIn(text) {
  const phrase = text.match(/(?:^|\bis )an? ([^.;]{1,70}?)\b(?:fragrance|eau de parfum|extrait|perfume|scent)\b/i)?.[1] ?? "";
  const words = phrase.toLowerCase().split(/[^a-z]+/);
  return [...new Set(words.flatMap((w) => familyNames.filter((f) => f.toLowerCase() === w)))];
}

const words = (text) => text.toLowerCase().replace(/(\d) ml\b/g, "$1ml").split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const filler = new Set(words("is a an the by in of perfume perfumes fragrance bottle brand size"));
/** The description for our shop. Empty when it says no more than the name, brand and size beside it. */
export function describe(text, name, brand) {
  const own = ownText(text);
  const known = new Set([...words(name), ...words(brand)]);
  return words(own).every((w) => known.has(w) || filler.has(w)) ? "" : own;
}
