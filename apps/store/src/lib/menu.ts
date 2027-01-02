import { categoryLabel } from "@/data/products";

const FIRST = ["For Her", "For Him", "Unisex", "Mini"];

/** Women, Men, Unisex, Mini, and then what the owner added. A category the shop does not have is not there. */
export const inOrder = (categories: string[]) => [...FIRST.filter((c) => categories.includes(c)), ...categories.filter((c) => !FIRST.includes(c))];
export const categoryHref = (category: string) => `/shop?category=${encodeURIComponent(category)}`;

/** Gifting and Sale are in the menu only while there are such products. */
export type Extras = { gifts: boolean; onSale: boolean };

/** The links of the black menu and of the drawer on a phone. */
export const menuLinks = (categories: string[], { gifts, onSale }: Extras): { label: string; href: string; sale?: true }[] => [
  ...inOrder(categories).map((c) => ({ label: categoryLabel(c), href: categoryHref(c) })),
  ...(gifts ? [{ label: "Gifting", href: "/gifting" }] : []),
  { label: "Brands", href: "/brands" },
  { label: "New in", href: "/new" },
  ...(onSale ? [{ label: "Sale", href: "/sale", sale: true as const }] : []),
];
