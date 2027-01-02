// Product types and helpers. The products themselves are in Supabase (see ./supabase.ts).

/**
 * units: bottles in one pack. price: what it costs now. was: the normal price during a sale.
 * stock: null means in stock with no count; 0 means out of stock. backorder: can be ordered even then.
 */
export type Size = {
  ml: number;
  units: number;
  price: number;
  was: number | null;
  stock: number | null;
  backorder: boolean;
  discontinued: boolean;
  image: string; // a picture of this size; may be empty
};

export type Product = {
  id: string;
  slug: string;
  name: string;
  brand: string;
  categories: string[];
  family: string; // the main scent family; empty: not known
  secondFamily: string;
  line: string; // the tagline
  description: string;
  howToWear: string;
  notes: { top: string[]; heart: string[]; base: string[] };
  sizes: Size[]; // smallest first
  image: string; // an https link
  notesImage: string; // ingredient photo for ORVEL; may be empty
  photos: string[]; // extra pictures of the product
  visible: boolean;
  addedOrder: number; // higher is newer
  bestSeller: boolean;
  newArrival: boolean;
  popular: boolean;
};

/** The size whose price a list shows: the cheapest one for sale. Undefined when the product has no size at all. */
export const mainSize = (p: Product): Size | undefined => p.sizes.filter((s) => !s.discontinued).sort((a, b) => a.price - b.price)[0] ?? p.sizes[0];
export const allNotes = (p: Product) => [...p.notes.top, ...p.notes.heart, ...p.notes.base];
export const inStock = (s: Size) => s.stock === null || s.stock > 0;
const LABELS: Record<string, string> = { "For Him": "Men", "For Her": "Women" };
/** How a category is shown. The database and links keep the names "For Him" and "For Her". */
export const categoryLabel = (name: string) => LABELS[name] ?? name;
/** The name in the database, also for a link that says "Men". */
export const categoryName = (label: string) => Object.keys(LABELS).find((name) => LABELS[name] === label) ?? label;

/** The categories that say who a perfume is for. */
export const GENDER = ["For Him", "For Her", "Unisex"];

export const canBuy = (s: Size) => !s.discontinued && (inStock(s) || s.backorder);
/** Why a size cannot be bought, in a few words. Empty when it can. */
export const whyNot = (s: Size) => (s.discontinued ? "Discontinued" : canBuy(s) ? "" : "Out of stock");
/** The most of one size a customer can put in the bag. */
export const maxQty = (s: Size) => (s.discontinued ? 0 : s.backorder ? 99 : (s.stock ?? 99));
export const sizeLabel = (s: { ml: number; units?: number }) => ((s.units ?? 1) > 1 ? `${s.units} × ${s.ml} ml` : `${s.ml} ml`);
export const money = (n: number) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(n);
