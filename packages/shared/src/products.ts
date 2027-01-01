// Product types and helpers. The products themselves are in Supabase (see ./supabase.ts).

/** units: bottles in one pack. stock: null means in stock with no count; 0 means out of stock. */
export type Size = { ml: number; units: number; price: number; stock: number | null };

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
};

export const fromPrice = (p: Product) => p.sizes[0].price;
export const allNotes = (p: Product) => [...p.notes.top, ...p.notes.heart, ...p.notes.base];
export const inStock = (s: Size) => s.stock === null || s.stock > 0;
/** The most of one size a customer can put in the bag. */
export const maxQty = (s: Size) => s.stock ?? 99;
export const sizeLabel = (s: { ml: number; units?: number }) => ((s.units ?? 1) > 1 ? `${s.units} × ${s.ml} ml` : `${s.ml} ml`);
export const money = (n: number) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(n);
