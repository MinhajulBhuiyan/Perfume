// All sample data lives in this file. Names, notes and prices are invented.
// To use a real photo, put it in /public/products and set `image: "/products/x.jpg"`.

export type Family = "Oud" | "Floral" | "Woody" | "Fresh";
export type BottleShape = "column" | "flacon" | "orb" | "slab";

export type Product = {
  slug: string;
  name: string;
  family: Family;
  line: string;
  description: string;
  notes: { top: string[]; heart: string[]; base: string[] };
  sizes: { ml: number; price: number }[];
  shape: BottleShape;
  liquid: string;
  addedOrder: number; // higher is newer
  bestSeller?: boolean;
  image?: string;
};

const sizes = (small: number) => [
  { ml: 30, price: small },
  { ml: 50, price: small + 18 },
  { ml: 100, price: small + 44 },
];

export const families: { name: Family; mood: string; liquid: string; shape: BottleShape }[] = [
  { name: "Oud", mood: "Resin, smoke and dark wood", liquid: "#6b2b1f", shape: "slab" },
  { name: "Floral", mood: "Petals after warm rain", liquid: "#b4657a", shape: "orb" },
  { name: "Woody", mood: "Cedar, vetiver, dry earth", liquid: "#8a6a32", shape: "column" },
  { name: "Fresh", mood: "Citrus peel and cool air", liquid: "#5f8f86", shape: "flacon" },
];

export const products: Product[] = [
  {
    slug: "amber-vigil", name: "Amber Vigil", family: "Oud",
    line: "Smoked oud over warm amber",
    description: "A deep evening scent that opens bright with saffron, then settles into resin and wood.",
    notes: { top: ["Saffron", "Pink pepper"], heart: ["Damask rose", "Incense"], base: ["Oud", "Amber", "Leather"] },
    sizes: sizes(52), shape: "slab", liquid: "#8a3a1c", addedOrder: 3, bestSeller: true,
  },
  {
    slug: "rose-hour", name: "Rose Hour", family: "Floral",
    line: "Rose, pear and soft musk",
    description: "A generous rose, lifted by crisp pear and kept close to the skin with musk.",
    notes: { top: ["Pear", "Bergamot"], heart: ["Rose", "Peony"], base: ["White musk", "Cedar"] },
    sizes: sizes(44), shape: "orb", liquid: "#b4657a", addedOrder: 4, bestSeller: true,
  },
  {
    slug: "cedar-letter", name: "Cedar Letter", family: "Woody",
    line: "Dry cedar and vetiver",
    description: "Quiet and clean, like paper, pencil shavings and a walk through pine.",
    notes: { top: ["Juniper", "Cardamom"], heart: ["Iris", "Cedar"], base: ["Vetiver", "Sandalwood"] },
    sizes: sizes(46), shape: "column", liquid: "#8a6a32", addedOrder: 2, bestSeller: true,
  },
  {
    slug: "salt-meridian", name: "Salt Meridian", family: "Fresh",
    line: "Sea salt, grapefruit and sage",
    description: "Bright and mineral, made for warm afternoons and open windows.",
    notes: { top: ["Grapefruit", "Lime"], heart: ["Sage", "Sea salt"], base: ["Driftwood", "Ambergris accord"] },
    sizes: sizes(38), shape: "flacon", liquid: "#5f8f86", addedOrder: 6, bestSeller: true,
  },
  {
    slug: "velvet-oud", name: "Velvet Oud", family: "Oud",
    line: "Plum, oud and vanilla",
    description: "A softer oud, rounded with dark plum and a slow vanilla finish.",
    notes: { top: ["Plum", "Cinnamon"], heart: ["Oud", "Violet"], base: ["Vanilla", "Benzoin"] },
    sizes: sizes(58), shape: "column", liquid: "#5a1f3a", addedOrder: 7,
  },
  {
    slug: "jasmine-atlas", name: "Jasmine Atlas", family: "Floral",
    line: "Night jasmine and neroli",
    description: "White flowers at dusk, with green neroli and a honeyed trail.",
    notes: { top: ["Neroli", "Mandarin"], heart: ["Jasmine", "Orange blossom"], base: ["Honey", "Musk"] },
    sizes: sizes(42), shape: "flacon", liquid: "#c09a4a", addedOrder: 8,
  },
  {
    slug: "fig-and-smoke", name: "Fig and Smoke", family: "Woody",
    line: "Green fig with guaiac wood",
    description: "Milky fig leaf against a thread of woodsmoke.",
    notes: { top: ["Fig leaf", "Black currant"], heart: ["Fig milk", "Geranium"], base: ["Guaiac wood", "Tonka"] },
    sizes: sizes(48), shape: "orb", liquid: "#5d6b3a", addedOrder: 5,
  },
  {
    slug: "first-frost", name: "First Frost", family: "Fresh",
    line: "Bergamot, mint and white tea",
    description: "Cool, clear and light enough to wear every day.",
    notes: { top: ["Bergamot", "Mint"], heart: ["White tea", "Lily of the valley"], base: ["Clean musk", "Ash wood"] },
    sizes: sizes(36), shape: "slab", liquid: "#6d8aa6", addedOrder: 1,
  },
];

export const getProduct = (slug: string) => products.find((p) => p.slug === slug);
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
