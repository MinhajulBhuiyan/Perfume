// The owner's own texts and pictures: website settings, home page, information pages and banners.
// What is typed is checked here before it is saved, and once more when the shop reads it.
import type { PictureKind } from "./picture.ts";
import { parseRich, safeLink, safePicture, type RichDoc, type RichNode } from "./rich.ts";

/** The one address of the shop, without / at the end. */
export const SHOP_ADDRESS = "https://www.sporshiya.com";

/** What the shop shows while the owner has written nothing else. */
export const DEFAULTS = {
  name: "Sporshiya",
  tagline: "Oud, floral, woody and fresh",
  hero_title: "Oud, rose, cedar and sea salt.",
  hero_button: "Shop perfumes",
  hero_button_link: "/shop",
  hero_button2: "Browse brands",
  hero_button2_link: "/brands",
  featured_title: "Featured",
  new_title: "New arrivals",
  cheap_title: "£10 and under",
  brands_title: "Shop by brand",
};
export type Words = typeof DEFAULTS;

export type SiteField = {
  key: string;
  label: string;
  kind: "text" | "area" | "picture" | "link" | "email" | "phone" | "whatsapp" | "social" | "day" | "number" | "check";
  hint?: string;
  max?: number;
  required?: boolean;
  picture?: PictureKind;
  host?: string; // social: the website it must be on
  rows?: number; // area: how high it is
};
export type SiteSection = { title: string; about?: string; fields: SiteField[] };

const social = (key: string, label: string, host: string): SiteField => ({ key, label, kind: "social", host, hint: `such as https://www.${host}/your-name` });
const SOCIAL_FIELDS = [
  social("instagram", "Instagram", "instagram.com"), social("facebook", "Facebook", "facebook.com"), social("tiktok", "TikTok", "tiktok.com"),
  social("youtube", "YouTube", "youtube.com"), social("x", "X", "x.com"), social("pinterest", "Pinterest", "pinterest.com"),
];
export const SOCIAL = SOCIAL_FIELDS.map(({ key, label }) => ({ key, label }));

export const BUSINESS: SiteSection[] = [
  {
    title: "Name",
    about: "Leave a field empty to keep the original. It is shown in grey.",
    fields: [
      { key: "name", label: "Business name", kind: "text", max: 30, hint: "at the top of the shop and in the page titles" },
      { key: "tagline", label: "Slogan", kind: "text", max: 60, hint: "in the footer and in the title of the home page, without a full stop" },
    ],
  },
  {
    title: "Contact details",
    about: "Customers see these in the footer and on the Contact page. What is empty is not shown.",
    fields: [
      { key: "email", label: "Email", kind: "email", max: 120 },
      { key: "phone", label: "Phone", kind: "phone", max: 30 },
      { key: "whatsapp", label: "WhatsApp number", kind: "whatsapp", max: 30, hint: "with the country code, such as +44 7123 456789. It shows a round WhatsApp button in the shop" },
      { key: "address", label: "Address", kind: "area", max: 300 },
    ],
  },
  { title: "Social media", about: "The full link of your own page. What is empty is not shown.", fields: SOCIAL_FIELDS },
];

const LINK = "a page of the shop, such as /shop, or a full link that starts with https://";

export const HOME: SiteSection[] = [
  {
    title: "Main picture and text",
    about: "Leave a field empty to keep the original. It is shown in grey.",
    fields: [
      { key: "hero_title", label: "Heading", kind: "text", max: 60 },
      { key: "hero_text", label: "Text under it", kind: "text", max: 140, hint: "empty: the number of perfumes and brands, counted automatically" },
      { key: "hero_button", label: "First button", kind: "text", max: 24 },
      { key: "hero_button_link", label: "Link of the first button", kind: "link", hint: LINK },
      { key: "hero_button2", label: "Second button", kind: "text", max: 24 },
      { key: "hero_button2_link", label: "Link of the second button", kind: "link", hint: LINK },
      { key: "hero_wide", label: "Main picture for computers", kind: "picture", picture: "hero_wide", hint: "wide, at least 1600 pixels. Keep the left side calm: the text is there" },
      { key: "hero_tall", label: "Main picture for phones", kind: "picture", picture: "hero_tall", hint: "tall, at least 800 pixels wide. Keep the top calm: the text is there. Empty: the picture for computers, cut to fit" },
      { key: "hero_alt", label: "What the main picture shows", kind: "text", max: 150, hint: "for people who cannot see it" },
    ],
  },
  {
    title: "Headings",
    about: "The products in these rows are chosen automatically. Products with the tick “Featured” come first.",
    fields: [
      { key: "new_title", label: "Heading of the newest perfumes", kind: "text", max: 40 },
      { key: "cheap_title", label: "Heading of the perfumes up to £10", kind: "text", max: 40, hint: "this row always shows perfumes of £10 or less" },
      { key: "brands_title", label: "Heading of the brands", kind: "text", max: 40 },
    ],
  },
];
export const FEATURED_TITLE: SiteField = { key: "featured_title", label: "Heading of the row", kind: "text", max: 40 };
export const MAX_FEATURED = 8;
/** The field for the picture of a category. */
export const categoryField = (name: string, label: string): SiteField => ({ key: `category ${name}`, label, kind: "picture", picture: "category", hint: "square, at least 500 pixels" });

export const BANNER: SiteSection[] = [
  {
    title: "Text",
    fields: [
      { key: "title", label: "Heading", kind: "text", max: 80, required: true },
      { key: "text", label: "Text", kind: "area", max: 240 },
      { key: "button", label: "Words on the button", kind: "text", max: 24 },
      { key: "link", label: "Link of the button", kind: "link", hint: LINK },
    ],
  },
  {
    title: "Picture",
    about: "Without a picture the banner shows only the text.",
    fields: [
      { key: "image_wide", label: "Wide picture", kind: "picture", picture: "banner_wide", hint: "at least 1200 pixels wide. It is cut to a strip of 21 by 9" },
      { key: "image_tall", label: "Picture for phones", kind: "picture", picture: "banner_tall", hint: "at least 700 pixels wide. It is cut to 4 by 3. Empty: the wide one" },
      { key: "image_alt", label: "What the picture shows", kind: "text", max: 150, hint: "for people who cannot see it. Include the words that are in the picture" },
    ],
  },
  {
    title: "When",
    fields: [
      { key: "active", label: "On", kind: "check", hint: "customers can see it on its days" },
      { key: "starts_on", label: "First day", kind: "day", hint: "empty: at once" },
      { key: "ends_on", label: "Last day", kind: "day", hint: "empty: until you turn it off. Days are in UK time, and the last day is included" },
      { key: "position", label: "Order", kind: "number", hint: "1 is first. The shop shows one banner at a time: the first one that is on" },
    ],
  },
];

export type Content = Record<string, string>;
export type Errors = Record<string, string>;
/** The ids of the chosen products in the owner's order, or else one collection. */
export type Featured = { products: string[]; collection: string };

/** A page of the shop, such as /shop, or a full link. Empty when it is neither: nothing that could run code gets through. */
export function ownLink(v: unknown): string {
  if (typeof v !== "string" || v.length > 500) return "";
  const text = v.trim();
  return /^\/(?![/\\])[^\s\\<>"]*$/.test(text) ? text : safeLink(text);
}

const isDay = (v: string) => /^2\d{3}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
/** A phone number as WhatsApp wants it, such as 447123456789. Empty without a country code. */
export const waNumber = (v: string) => {
  const digits = v.replace(/\(0\)/g, "").replace(/\D/g, "").replace(/^00/, "");
  return /^[1-9]\d{8,14}$/.test(digits) ? digits : "";
};

/** One typed value as it is kept. Throws the message for the form. */
function read(f: SiteField, raw: unknown): string {
  const given = typeof raw === "string" ? raw : "";
  // A longer text may have line breaks; everything else is one line.
  const v = f.kind === "area" ? given.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, " ").trim() : given.replace(/[\u0000-\u001f\u007f\s]+/g, " ").trim();
  if (!v) {
    if (f.required) throw `${f.label} is needed.`;
    return "";
  }
  if (f.max && v.length > f.max) throw `At most ${f.max} letters. This has ${v.length}.`;
  switch (f.kind) {
    case "email":
      if (!/^[^\s@<>"',;:?&]+@[^\s@<>"',;:?&]+\.[a-z]{2,}$/i.test(v)) throw "Enter an email address, such as name@example.com.";
      return v;
    case "phone":
      if (!/^\+?[\d\s()-]+$/.test(v) || v.replace(/\D/g, "").length < 7) throw "Enter a phone number, such as 020 7946 0000.";
      return v;
    case "whatsapp":
      if (!/^[+\d\s()-]+$/.test(v) || !waNumber(v)) throw "Enter the number with the country code, such as +44 7123 456789.";
      return v;
    case "link":
      if (!ownLink(v)) throw "Enter a page of the shop, such as /shop, or a full link that starts with https://.";
      return ownLink(v);
    case "social": {
      const link = safeLink(v);
      const host = link.startsWith("https://") ? new URL(link).hostname : "";
      if (host !== f.host && !host.endsWith(`.${f.host}`)) throw `Enter the full link of your page, such as https://www.${f.host}/your-name.`;
      return link;
    }
    case "picture":
      if (!safePicture(v)) throw "Upload the picture again.";
      return v;
    case "day":
      if (!isDay(v)) throw "Choose a day.";
      return v;
    case "number":
      if (!/^[1-9]\d{0,2}$/.test(v)) throw "Enter a whole number from 1 to 999.";
      return v;
    case "check":
      return v === "yes" ? "yes" : "";
    default:
      return v;
  }
}

const fieldsOf = (sections: SiteSection[]) => sections.flatMap((s) => s.fields);
/** Is this the address of a picture that was uploaded in the panel? */
type Ours = (link: string) => boolean;

/** Checks what was typed. Empty values are left out. */
export function parseSite(fields: SiteField[], input: Record<string, unknown>, ours: Ours) {
  const content: Content = {};
  const errors: Errors = {};
  for (const f of fields)
    try {
      const v = read(f, input[f.key]);
      if (v && f.kind === "picture" && !ours(v)) throw "Upload the picture. A link of another website cannot be used here.";
      if (v) content[f.key] = v;
    } catch (message) {
      if (typeof message !== "string") throw message;
      errors[f.key] = message;
    }
  return { content, errors };
}

export function parseBanner(input: Record<string, unknown>, ours: Ours) {
  const { content: c, errors } = parseSite(fieldsOf(BANNER), input, ours);
  if (c.button && !c.link) errors.link ??= "Enter where the button goes to, or leave its words empty.";
  if (c.link && !c.button) errors.button ??= "Enter the words on the button, such as Shop now.";
  if (c.starts_on && c.ends_on && c.ends_on < c.starts_on) errors.ends_on = "The last day cannot be before the first day.";
  if (c.image_tall && !c.image_wide) errors.image_wide ??= "Add the wide picture too.";
  if (Object.keys(errors).length) return { errors };
  const text = (key: string) => c[key] ?? "";
  return {
    row: {
      title: c.title, text: text("text"), button: text("button"), link: text("link"), image_wide: text("image_wide"), image_tall: text("image_tall"), image_alt: text("image_alt"),
      active: c.active === "yes", starts_on: c.starts_on ?? null, ends_on: c.ends_on ?? null, position: Number(c.position ?? 1),
    },
  };
}
export type BannerRow = Banner & { id: number; active: boolean; starts_on: string | null; ends_on: string | null; position: number };

/** Today in the UK, as 2027-01-02. */
export const ukToday = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/London" }).format(new Date()); // Swedish dates are written so
export type BannerState = "off" | "ended" | "later" | "on";
export const bannerState = (b: Pick<BannerRow, "active" | "starts_on" | "ends_on">, today: string): BannerState =>
  !b.active ? "off" : b.ends_on && b.ends_on < today ? "ended" : b.starts_on && b.starts_on > today ? "later" : "on";

// What the shop reads ---------------------------------------------------------------------------------

export type Banner = { title: string; text: string; link: string; button: string; image_wide: string; image_tall: string; image_alt: string };
export type PageLink = { slug: PageSlug; title: string };
export type Site = {
  business: Content;
  home: Content;
  featured: Featured; // here the collection is its name
  categories: Record<string, string>; // pictures, by the name of the category
  pages: PageLink[]; // the published ones, in the order of the footer
  banner?: Banner;
};

const object = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const all = (v: unknown) => (Array.isArray(v) ? v : []);
const text = (v: unknown, most = 500) => (typeof v === "string" ? v.slice(0, most) : "");

/** What the database gives, with only what is known and safe in it. A wrong value counts as empty. */
export function readSite(data: unknown): Site {
  const d = object(data);
  const home = object(d.home);
  const good = (fields: SiteField[], from: unknown) => parseSite(fields, object(from), () => true).content;
  const b = object(d.banner);
  const button = ownLink(b.link) && text(b.button);
  return {
    business: good(fieldsOf(BUSINESS), d.business),
    home: good([...fieldsOf(HOME), FEATURED_TITLE], home),
    featured: { products: all(home.featured_products).filter((v) => typeof v === "string").slice(0, MAX_FEATURED), collection: text(d.collection) },
    categories: Object.fromEntries(Object.entries(object(home.category_pictures)).map(([name, v]) => [name, safePicture(v)]).filter(([, v]) => v)),
    pages: PAGES.flatMap(({ slug }) => {
      const title = text(all(d.pages).map(object).find((p) => p.slug === slug)?.title, 80);
      return title ? [{ slug, title }] : [];
    }),
    banner: text(b.title)
      ? { title: text(b.title), text: text(b.text), link: button && ownLink(b.link), button, image_wide: safePicture(b.image_wide), image_tall: safePicture(b.image_tall), image_alt: text(b.image_alt) }
      : undefined,
  };
}

// Information pages -----------------------------------------------------------------------------------

const h = (words: string): RichNode => ({ type: "heading", attrs: { level: 3 }, content: [{ type: "text", text: words }] });
const p = (words: string): RichNode => ({ type: "paragraph", content: [{ type: "text", text: words }] });

/** In the order of the footer. start: what the form begins with. Everything that only the owner knows is a [blank]. */
export const PAGES = [
  {
    slug: "about",
    title: "About",
    start: [p("[Who started the shop, when and why]"), h("Our perfumes"), p("[Where the perfumes come from, and how you choose them]")],
  },
  {
    slug: "contact",
    title: "Contact",
    start: [p("[When you answer, such as your opening hours]")],
  },
  {
    slug: "delivery",
    title: "Delivery",
    start: [
      h("Where we deliver"), p("[The places you deliver to, and the places you do not]"),
      h("Delivery prices"), p("[Your delivery prices, and free delivery if you have it]"),
      h("Delivery times"), p("[How long it takes, and with which company]"),
      h("Late, lost or damaged parcels"), p("[What the customer should do, and what you do]"),
    ],
  },
  {
    slug: "returns",
    title: "Returns and refunds",
    start: [
      h("How long you have"), p("[The number of days to return an order]"),
      h("What you can return"), p("[Your rule for unopened and for opened perfumes]"),
      h("How to return something"), p("[The steps, the address, and who pays for it]"),
      h("Refunds"), p("[How and when the money is paid back]"),
      h("Damaged or wrong items"), p("[What the customer should do, and what you do]"),
    ],
  },
  {
    slug: "faq",
    title: "FAQ",
    start: [h("[A question that customers ask]"), p("[Your answer]"), h("[Another question]"), p("[Your answer]")],
  },
  {
    slug: "privacy",
    title: "Privacy",
    start: [
      h("Who we are"), p("[The legal name and address of the business, and who to write to about personal data]"),
      // What the shop really does: change this when the shop changes.
      h("What we keep"), p("When you order, we keep your name, email address, phone number, delivery address and what you ordered. With an account, we also keep your saved addresses. To prevent misuse, we keep a scrambled form of your internet address for a short time."),
      p("Your bag, your comparison and the perfumes you looked at are kept only in your own browser. When you log in, the shop uses cookies to keep you logged in."),
      h("Why we keep it, and for how long"), p("[The reasons, and how long you keep orders and accounts]"),
      h("Who else sees it"), p("[The companies you use, such as for the website, the database, email, delivery and payment]"),
      h("Your rights"), p("[The customer’s rights and how to complain: ask a legal adviser]"),
    ],
  },
  {
    slug: "terms",
    title: "Terms",
    start: [
      h("Who you buy from"), p("[The legal name, address and company number of the business]"),
      h("Orders and prices"), p("[When an order is accepted, and what the price includes]"),
      h("Payment"), p("[How customers pay, and when]"),
      h("Delivery and returns"), p("[A short summary that agrees with your Delivery and Returns pages]"),
      h("Legal"), p("[Responsibility and the law that applies: ask a legal adviser]"),
    ],
  },
] as const satisfies { slug: string; title: string; start: RichNode[] }[];
export type PageSlug = (typeof PAGES)[number]["slug"];
export const isPage = (v: unknown): v is PageSlug => PAGES.some((page) => page.slug === v);
export const pageInfo = (slug: PageSlug) => PAGES.find((page) => page.slug === slug)!;

/** What still has to be filled in: every text between square brackets. */
export const blanks = (words: string): string[] => words.match(/\[[^\]]*\]/g) ?? [];

export type PageRow = { slug: PageSlug; title: string; body: string; rich: RichDoc | null; meta_description: string; published: boolean };

const TITLE: SiteField = { key: "title", label: "Title", kind: "text", max: 60, required: true };
const IN_GOOGLE: SiteField = { key: "meta_description", label: "Description in Google", kind: "text", max: 320 };

/** An information page as it is typed in the panel. reachable: a contact detail is filled in, so Contact needs no text of its own. */
export function parsePage(slug: PageSlug, input: Record<string, unknown>, reachable: boolean): { row: PageRow } | { errors: Errors } {
  const { content, errors } = parseSite([TITLE, IN_GOOGLE], input, () => true);
  const { title = "", meta_description = "" } = content;
  const published = input.published === "yes";
  let body = "";
  let rich: RichDoc | null = null;
  try {
    const made = parseRich(text(input.body, 100_000), 20_000);
    body = made.plain;
    rich = made.doc ?? null;
  } catch (message) {
    if (typeof message !== "string") throw message;
    errors.body = message;
  }
  if (published && !errors.body) {
    const left = blanks([title, body, meta_description].join(" ")).length;
    if (left) errors.published = `Not published: ${left === 1 ? "one blank between [ ] is" : `${left} blanks between [ ] are`} not filled in yet. Fill them in or delete them, or save the page as a draft.`;
    else if (!body && !rich && slug !== "contact") errors.published = "Not published: the page has no text yet.";
    else if (!body && !rich && !reachable) errors.published = "Not published: fill in a contact detail in Website settings first, or write a text here.";
  }
  return Object.keys(errors).length ? { errors } : { row: { slug, title, body, rich, meta_description, published } };
}
