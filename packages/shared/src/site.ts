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
  ovals_title: "The collection in ovals",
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
      { key: "tagline", label: "Slogan", kind: "text", max: 60, hint: "in the title of the home page, as browsers and Google show it, without a full stop" },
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

/** The tabs of the home page, in this order. One without products is not in the shop. */
export const TABS = [
  { key: "new", title: "New in", about: "Nothing chosen: products with the tick “New arrival” first, and then the newest ones." },
  { key: "offers", title: "Offers", about: "Only products with a sale price are shown here, also when you choose them yourself. Enter a sale price on the page of the product. Nothing chosen: products on sale, those with the tick “Featured” first. No sale prices: no tab." },
  { key: "best", title: "Best sellers", about: "Nothing chosen: products with the tick “Best seller”. None of those: the products that sold most in paid orders of the last 90 days. No paid orders: no tab." },
] as const;
export type TabKey = (typeof TABS)[number]["key"];
/** The ids of the chosen products for each tab, in the owner's order. */
export type TabPicks = Record<TabKey, string[]>;
export const MAX_PICKS = 8;
/** The chosen products of each tab, from what was typed or kept. */
export function readPicks(v: unknown): TabPicks {
  const given = object(v);
  return Object.fromEntries(TABS.map(({ key }) => [key, [...new Set(all(given[key]).filter((id) => typeof id === "string"))]])) as TabPicks;
}

const advert = (n: number): SiteField[] => [
  { key: `advert${n}_picture`, label: `Picture of advert ${n}`, kind: "picture", picture: "advert", hint: "wide, at least 1000 pixels. It is cut to about 2 by 1, such as 1200 by 580" },
  { key: `advert${n}_alt`, label: `What advert ${n} shows`, kind: "text", max: 150, hint: "for people who cannot see it. Include the words that are in the picture" },
  { key: `advert${n}_link`, label: `Where advert ${n} goes`, kind: "link", hint: LINK },
];
export const ADVERTS: SiteSection = { title: "Two adverts", about: "Two pictures beside each other, under the round pictures. Without a picture it is not in the shop.", fields: [...advert(1), ...advert(2)] };
export const HEADINGS: SiteSection = {
  title: "Headings",
  about: "Leave a field empty to keep the original. It is shown in grey.",
  fields: [
    { key: "ovals_title", label: "Heading of the ovals", kind: "text", max: 40 },
    { key: "brands_title", label: "Heading of the brands", kind: "text", max: 40 },
  ],
};
const HOME = [ADVERTS, HEADINGS];
/** Round pictures that are not of a category. Gift sets and Sale are in the shop only while there are such products. */
export const GIFTS = "Gift sets";
export const NEW_IN = "New in";
export const SALE = "Sale";
/** The field for the picture of a category. */
export const categoryField = (name: string, label: string): SiteField => ({ key: `category ${name}`, label, kind: "picture", picture: "category", hint: "square, at least 500 pixels. It is cut to a circle" });

export const TRUST = ["trust_1", "trust_2", "trust_3", "trust_4"];
/** The offer bar above the header, and the strip under the menu. They are on every page. */
export const TOP: SiteSection[] = [
  {
    title: "Offer bar",
    about: "The green bar at the very top.",
    fields: [
      { key: "offer_on", label: "On", kind: "check", hint: "customers can see it" },
      { key: "offer_text", label: "Text", kind: "text", max: 90 },
      { key: "offer_button", label: "Words of the link", kind: "text", max: 24, hint: "such as Shop now. Empty: no link" },
      { key: "offer_link", label: "Where the link goes", kind: "link", hint: LINK },
    ],
  },
  {
    title: "Trust strip",
    about: "Up to four short texts under the black menu. Customers rely on them: turn the strip on only when each one is true.",
    fields: [
      { key: "trust_on", label: "On", kind: "check", hint: "customers can see it" },
      ...TRUST.map((key, i): SiteField => ({ key, label: `Text ${i + 1}`, kind: "text", max: 40, hint: i ? undefined : "an empty text is not shown" })),
    ],
  },
];
/** What the form begins with while nothing was ever saved. Both are off. */
export const TOP_START: Content = { trust_1: "UK delivery", trust_2: "Secure payment by Stripe", trust_3: "14-day returns" };

export const POPUP: SiteSection[] = [
  {
    title: "When",
    fields: [
      { key: "popup_on", label: "On", kind: "check", hint: "customers can see it on its days" },
      { key: "starts_on", label: "First day", kind: "day", hint: "empty: at once" },
      { key: "ends_on", label: "Last day", kind: "day", hint: "empty: until you turn it off. Days are in UK time, and the last day is included" },
    ],
  },
  {
    title: "Words",
    about: "Each visitor sees it once. With another headline or picture it counts as a new popup, and everybody sees that once.",
    fields: [
      { key: "title", label: "Headline", kind: "text", max: 60 },
      { key: "text", label: "Short text", kind: "area", max: 200 },
      { key: "button", label: "Words on the button", kind: "text", max: 24, hint: "such as Shop now. Empty: no button" },
      { key: "link", label: "Where the button goes", kind: "link", hint: LINK },
    ],
  },
  {
    title: "Picture",
    about: "Without a picture the popup shows only the words.",
    fields: [
      { key: "picture", label: "Picture", kind: "picture", picture: "popup", hint: "at least 600 pixels wide. On a computer it is cut to about 3 by 4, on a phone to 16 by 9: keep what matters in the middle" },
      { key: "picture_alt", label: "What the picture shows", kind: "text", max: 150, hint: "for people who cannot see it. Include the words that are in the picture" },
    ],
  },
];

export const BANNER: SiteSection[] = [
  {
    title: "Text",
    fields: [
      { key: "label", label: "Small words above the heading", kind: "text", max: 30, hint: "such as New collection" },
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
      { key: "image_wide", label: "Picture for computers", kind: "picture", picture: "banner_wide", hint: "at least 1200 pixels wide. On a computer it is the right half of the banner, cut to about 4 by 3" },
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
      { key: "position", label: "Order", kind: "number", hint: "1 is first. The shop shows at most six banners, and customers go from one to the next themselves" },
    ],
  },
];

export type Content = Record<string, string>;
export type Errors = Record<string, string>;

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

export function parseTop(input: Record<string, unknown>, ours: Ours) {
  const { content: c, errors } = parseSite(fieldsOf(TOP), input, ours);
  if (c.offer_button && !c.offer_link) errors.offer_link ??= "Enter where the link goes to, or leave its words empty.";
  if (c.offer_link && !c.offer_button) errors.offer_button ??= "Enter the words of the link, such as Shop now.";
  if (c.offer_on && !c.offer_text) errors.offer_text ??= "Enter the text, or turn the offer bar off.";
  if (c.trust_on && !TRUST.some((key) => c[key])) errors.trust_1 ??= "Enter a text, or turn the trust strip off.";
  return { content: c, errors };
}

/** Button and days, as a banner and the popup have them. */
function checkCommon(c: Content, errors: Errors) {
  if (c.button && !c.link) errors.link ??= "Enter where the button goes to, or leave its words empty.";
  if (c.link && !c.button) errors.button ??= "Enter the words on the button, such as Shop now.";
  if (c.starts_on && c.ends_on && c.ends_on < c.starts_on) errors.ends_on = "The last day cannot be before the first day.";
}

export function parsePopup(input: Record<string, unknown>, ours: Ours) {
  const { content: c, errors } = parseSite(fieldsOf(POPUP), input, ours);
  checkCommon(c, errors);
  if (c.popup_on && !c.title) errors.title ??= "Enter the headline, or turn the popup off.";
  return { content: c, errors };
}

export function parseHome(input: Record<string, unknown>, ours: Ours) {
  const { content: c, errors } = parseSite(fieldsOf(HOME), input, ours);
  for (const n of [1, 2]) if (c[`advert${n}_picture`] && !c[`advert${n}_alt`]) errors[`advert${n}_alt`] ??= "Say in a few words what the picture shows.";
  return { content: c, errors };
}

export function parseBanner(input: Record<string, unknown>, ours: Ours) {
  const { content: c, errors } = parseSite(fieldsOf(BANNER), input, ours);
  checkCommon(c, errors);
  if (c.image_tall && !c.image_wide) errors.image_wide ??= "Add the wide picture too.";
  if (Object.keys(errors).length) return { errors };
  const text = (key: string) => c[key] ?? "";
  return {
    row: {
      label: text("label"), title: c.title, text: text("text"), button: text("button"), link: text("link"), image_wide: text("image_wide"), image_tall: text("image_tall"), image_alt: text("image_alt"),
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

export type Banner = { label: string; title: string; text: string; link: string; button: string; image_wide: string; image_tall: string; image_alt: string };
export type Popup = { title: string; text: string; button: string; link: string; picture: string; alt: string };
export type PageLink = { slug: PageSlug; title: string };
export type Site = {
  business: Content;
  home: Content;
  tabs: TabPicks;
  adverts: { picture: string; alt: string; link: string }[];
  categories: Record<string, string>; // round pictures, by the name of the category
  pages: PageLink[]; // the published ones, in the order of the footer
  offer?: { text: string; button: string; link: string }; // while the offer bar is on
  trust: string[]; // the texts of the trust strip while it is on
  banners: Banner[]; // what is on today, in the owner's order
  popup?: Popup; // while it is on and on its days
};

const object = (v: unknown) => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const all = (v: unknown) => (Array.isArray(v) ? v : []);
const text = (v: unknown, most = 500) => (typeof v === "string" ? v.slice(0, most) : "");

/** What the database gives, with only what is known and safe in it. A wrong value counts as empty. */
export function readSite(data: unknown): Site {
  const d = object(data);
  const home = object(d.home);
  const good = (fields: SiteField[], from: unknown) => parseSite(fields, object(from), () => true).content;
  const words = good(fieldsOf(HOME), home);
  // Before 0017 the database gives only one banner.
  const banners = (Array.isArray(d.banners) ? d.banners : [d.banner]).map(object).filter((b) => text(b.title)).map((b): Banner => {
    const button = ownLink(b.link) && text(b.button);
    return { label: text(b.label), title: text(b.title), text: text(b.text), link: button && ownLink(b.link), button, image_wide: safePicture(b.image_wide), image_tall: safePicture(b.image_tall), image_alt: text(b.image_alt) };
  });
  const top = good(fieldsOf(TOP), d.top);
  const pop = good(fieldsOf(POPUP), d.popup);
  const popButton = (pop.link && pop.button) || "";
  const offerButton = (top.offer_link && top.offer_button) || "";
  return {
    offer: top.offer_on && top.offer_text ? { text: top.offer_text, button: offerButton, link: offerButton && top.offer_link } : undefined,
    trust: top.trust_on ? TRUST.flatMap((key) => top[key] ?? []) : [],
    business: good(fieldsOf(BUSINESS), d.business),
    home: words,
    tabs: readPicks(home.tabs),
    adverts: [1, 2].flatMap((n) => (words[`advert${n}_picture`] ? [{ picture: words[`advert${n}_picture`], alt: words[`advert${n}_alt`] ?? "", link: words[`advert${n}_link`] ?? "" }] : [])),
    categories: Object.fromEntries(Object.entries(object(home.category_pictures)).map(([name, v]) => [name, safePicture(v)]).filter(([, v]) => v)),
    pages: PAGES.flatMap(({ slug }) => {
      const title = text(all(d.pages).map(object).find((p) => p.slug === slug)?.title, 80);
      return title ? [{ slug, title }] : [];
    }),
    banners,
    popup: pop.popup_on && pop.title ? { title: pop.title, text: pop.text ?? "", button: popButton, link: popButton && pop.link, picture: pop.picture ?? "", alt: pop.picture_alt ?? "" } : undefined,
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
