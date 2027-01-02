export const sorts = {
  newest: "Newest",
  low: "Price: low to high",
  high: "Price: high to low",
};

/** What the shop page can be narrowed by. Each is in the address. */
export type Filters = {
  q: string;
  brand: string;
  category: string;
  families: string[];
  types: string[];
  notes: string[];
  collections: string[];
  countries: string[];
  regions: string[];
  concentrations: string[];
  seasons: string[];
  occasions: string[];
  ml: number[];
  max: number | null;
  inStock: boolean;
  sort: keyof typeof sorts;
  page: number;
};

/** The filters with several choices, and their names in the address. */
export const SEVERAL = {
  collections: "collection",
  families: "family",
  concentrations: "concentration",
  types: "type",
  notes: "note",
  seasons: "season",
  occasions: "occasion",
  countries: "country",
  regions: "region",
} as const;
export type Several = keyof typeof SEVERAL;
export const several = Object.keys(SEVERAL) as Several[];

export const noFilters = {
  brand: "", category: "", families: [], types: [], notes: [], collections: [], countries: [], regions: [], concentrations: [], seasons: [], occasions: [], ml: [], max: null, inStock: false,
} satisfies Partial<Filters>;

/** How many filters are on. The search text is not one. */
export const countFilters = (f: Filters) =>
  [f.brand, f.category, f.max, f.inStock].filter(Boolean).length + f.ml.length + several.reduce((n, key) => n + f[key].length, 0);

export function shopHref(f: Filters) {
  const params = new URLSearchParams();
  const set = (key: string, ...values: (string | number)[]) => values.forEach((v) => v && params.append(key, String(v)));
  set("q", f.q);
  set("brand", f.brand);
  set("category", f.category);
  for (const key of several) set(SEVERAL[key], ...f[key]);
  set("ml", ...f.ml);
  set("max", f.max ?? "");
  set("stock", f.inStock ? 1 : "");
  set("sort", f.sort === "newest" ? "" : f.sort);
  set("page", f.page > 1 ? f.page : "");
  const query = params.toString();
  return query ? `/shop?${query}` : "/shop";
}
