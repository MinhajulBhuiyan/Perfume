// Product types, helpers and the BUILT-IN sample data. Names, notes and prices are invented.
// The live data is in the Google Sheet (see ./sheets.ts). This list fills the Sheet once
// (npm run seed) and is what the store shows if the Sheet cannot be reached.

export const familyNames = ["Oud", "Floral", "Woody", "Fresh"] as const;
export type Family = (typeof familyNames)[number];

export type Size = { ml: number; price: number; stock: number };

export type Product = {
  id: string;
  slug: string;
  name: string;
  family: Family;
  line: string; // the tagline
  description: string;
  howToWear: string;
  notes: { top: string[]; heart: string[]; base: string[] };
  sizes: Size[]; // smallest first
  image: string; // a store photo (/images/...) or an https link
  notesImage: string; // ingredient photo for ORVEL; may be empty
  visible: boolean;
  addedOrder: number; // higher is newer
  bestSeller: boolean;
  ownPhoto: boolean; // false: labelled "Sample image" in the store
};

const sizes = (small: number): Size[] => [
  { ml: 30, price: small, stock: 20 },
  { ml: 50, price: small + 18, stock: 20 },
  { ml: 100, price: small + 44, stock: 20 },
];

export const families: { name: Family; mood: string }[] = [
  { name: "Oud", mood: "Resin, smoke and dark wood" },
  { name: "Floral", mood: "Rose, jasmine and peony" },
  { name: "Woody", mood: "Cedar, vetiver and sandalwood" },
  { name: "Fresh", mood: "Citrus, sea salt and tea" },
];

type Seed = Pick<Product, "slug" | "name" | "family" | "line" | "description" | "notes" | "sizes" | "addedOrder"> & { bestSeller?: boolean };

const seed: Seed[] = [
  {
    slug: "amber-vigil", name: "Amber Vigil", family: "Oud",
    line: "Smoked oud over warm amber",
    description: "A deep evening scent that opens bright with saffron, then settles into resin and wood.",
    notes: { top: ["Saffron", "Pink pepper"], heart: ["Damask rose", "Incense"], base: ["Oud", "Amber", "Leather"] },
    sizes: sizes(52), addedOrder: 3, bestSeller: true,
  },
  {
    slug: "rose-hour", name: "Rose Hour", family: "Floral",
    line: "Rose, pear and soft musk",
    description: "A generous rose, lifted by crisp pear and kept close to the skin with musk.",
    notes: { top: ["Pear", "Bergamot"], heart: ["Rose", "Peony"], base: ["White musk", "Cedar"] },
    sizes: sizes(44), addedOrder: 4, bestSeller: true,
  },
  {
    slug: "cedar-letter", name: "Cedar Letter", family: "Woody",
    line: "Dry cedar and vetiver",
    description: "Quiet and clean, like paper, pencil shavings and a walk through pine.",
    notes: { top: ["Juniper", "Cardamom"], heart: ["Iris", "Cedar"], base: ["Vetiver", "Sandalwood"] },
    sizes: sizes(46), addedOrder: 2, bestSeller: true,
  },
  {
    slug: "salt-meridian", name: "Salt Meridian", family: "Fresh",
    line: "Sea salt, grapefruit and sage",
    description: "Bright and mineral, made for warm afternoons and open windows.",
    notes: { top: ["Grapefruit", "Lime"], heart: ["Sage", "Sea salt"], base: ["Driftwood", "Ambergris accord"] },
    sizes: sizes(38), addedOrder: 6, bestSeller: true,
  },
  {
    slug: "velvet-oud", name: "Velvet Oud", family: "Oud",
    line: "Plum, oud and vanilla",
    description: "A softer oud, rounded with dark plum and a slow vanilla finish.",
    notes: { top: ["Plum", "Cinnamon"], heart: ["Oud", "Violet"], base: ["Vanilla", "Benzoin"] },
    sizes: sizes(58), addedOrder: 7,
  },
  {
    slug: "jasmine-atlas", name: "Jasmine Atlas", family: "Floral",
    line: "Night jasmine and neroli",
    description: "White flowers at dusk, with green neroli and a honeyed trail.",
    notes: { top: ["Neroli", "Mandarin"], heart: ["Jasmine", "Orange blossom"], base: ["Honey", "Musk"] },
    sizes: sizes(42), addedOrder: 8,
  },
  {
    slug: "fig-and-smoke", name: "Fig and Smoke", family: "Woody",
    line: "Green fig with guaiac wood",
    description: "Milky fig leaf against a thread of woodsmoke.",
    notes: { top: ["Fig leaf", "Black currant"], heart: ["Fig milk", "Geranium"], base: ["Guaiac wood", "Tonka"] },
    sizes: sizes(48), addedOrder: 5,
  },
  {
    slug: "first-frost", name: "First Frost", family: "Fresh",
    line: "Bergamot, mint and white tea",
    description: "Cool, clear and light enough to wear every day.",
    notes: { top: ["Bergamot", "Mint"], heart: ["White tea", "Lily of the valley"], base: ["Clean musk", "Ash wood"] },
    sizes: sizes(36), addedOrder: 1,
  },
];

export const HOW_TO_WEAR = "Spray on pulse points from about 15 cm. Let it dry without rubbing.";

export const builtInProducts: Product[] = seed.map((p) => ({
  ...p,
  id: p.slug,
  howToWear: HOW_TO_WEAR,
  image: `/images/products/${p.slug}.webp`,
  notesImage: `/images/notes/${p.slug}.webp`,
  visible: true,
  bestSeller: p.bestSeller ?? false,
  ownPhoto: false,
}));

/** Photos that ship with the store, for the operator panel's photo picker. */
export const storePhotos = {
  bottle: seed.map((p) => `/images/products/${p.slug}.webp`),
  notes: seed.map((p) => `/images/notes/${p.slug}.webp`),
};

export const fromPrice = (p: Product) => p.sizes[0].price;
export const allNotes = (p: Product) => [...p.notes.top, ...p.notes.heart, ...p.notes.base];
export const searchProducts = (list: Product[], query: string) => {
  const q = query.trim().toLowerCase();
  if (!q) return list;
  return list.filter((p) =>
    [p.name, p.family, p.line, ...allNotes(p)].join(" ").toLowerCase().includes(q),
  );
};
export const money = (n: number) =>
  new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" }).format(n);
