// The invoice, and the page "Business and invoices" of the panel. The database makes the invoice when the payment arrives
// (supabase/migrations/0016_payment.sql), and keeps it as it was then.
import { ukTime } from "./orders.ts";
import { BUSINESS, parseSite, type Content, type Errors, type SiteField, type SiteSection } from "./site.ts";

export type Invoice = {
  number: string;
  issued_at: string;
  order: string;
  seller: { legal_name: string; trading_name: string; address: string; email: string; phone: string; company_number: string; vat_number: string };
  customer: { name: string; email: string; phone: string };
  billing: string[];
  delivery: string[];
  items: { name: string; brand: string; size: string; qty: number; price: number; total: number }[];
  subtotal: number;
  discount: number;
  delivery_name: string;
  delivery_price: number;
  total: number;
  paid: number;
  paid_at: string;
  method: string;
  vat: { rate: number; net: number; amount: number } | null;
  terms: string;
  terms_link: string;
  returns_link: string;
  // What is true now, not when it was made.
  refunded: number;
  refunded_at: string | null;
};

/** A day in the UK, such as "2 Jan 2027". */
export const ukDay = (iso: string) => ukTime(iso).split(",")[0];

// The page in the panel --------------------------------------------------------------------------------

const same = (key: string) => BUSINESS.flatMap((s) => s.fields).find((f) => f.key === key)!;
/** These four are also in Website settings: it is one and the same text. */
export const SITE_KEYS = ["name", "address", "email", "phone"];

export const BUSINESS_FORM: SiteSection[] = [
  {
    title: "Your business",
    about: "These details are on every invoice. Trading name, address, email and phone are the same as in Website settings: a change here also changes the website.",
    fields: [
      { key: "legal_name", label: "Legal name", kind: "text", max: 150, hint: "needed. For a limited company the full name with Limited or Ltd, otherwise your own name" },
      { ...same("name"), label: "Trading name", hint: "the name of the shop" },
      { ...same("address"), hint: "needed for checkout" },
      { ...same("email"), label: "Contact email", hint: "needed for checkout" },
      same("phone"),
      { key: "company_number", label: "Company number", kind: "text", max: 30, hint: "only for a limited company" },
    ],
  },
  {
    title: "VAT",
    about: "Keep this off if the business is not registered for VAT. Shop prices do not change: the VAT is a part of them. It counts for new orders only.",
    fields: [
      { key: "vat_on", label: "The business is registered for VAT", kind: "check" },
      { key: "vat_number", label: "VAT number", kind: "text", max: 30, hint: "needed when VAT is on" },
      { key: "vat_rate", label: "VAT percentage", kind: "text", max: 10, hint: "needed when VAT is on" },
    ],
  },
  {
    title: "Parcel limits",
    about: "A bag that is over a limit cannot be ordered. The customer sees why. A product that is over a limit by itself says “Too large to send” in the shop, also while checkout is off.",
    fields: [
      { key: "max_ml", label: "Largest bottle in ml", kind: "text", max: 5 },
      { key: "max_bottles", label: "Most bottles in one order", kind: "text", max: 5, hint: "quantity times the bottles in a pack: 2 packs of 3 are 6 bottles" },
    ],
  },
  {
    title: "Short terms on the invoice",
    about: "This is a draft. Fill in every [blank], and let a legal adviser read it. Links to your Terms and Returns pages are added automatically.",
    fields: [{ key: "invoice_terms", label: "Terms", kind: "area", max: 2000, rows: 9 } satisfies SiteField],
  },
];

export type BusinessSettings = {
  legal_name: string; company_number: string; vat_on: boolean; vat_number: string; vat_rate: number | null; invoice_terms: string; max_ml: number; max_bottles: number;
};

/** The page as it is typed: what goes to the website's details and what to the settings of the checkout. */
export function parseBusiness(input: Record<string, unknown>): { errors: Errors } | { errors?: undefined; site: Content; settings: BusinessSettings } {
  const { content: c, errors } = parseSite(BUSINESS_FORM.flatMap((s) => s.fields), input, () => true);
  const text = (key: string) => c[key] ?? "";
  const whole = (key: string, most: number) => {
    const n = Number(text(key));
    if (!/^\d+$/.test(text(key)) || n < 1 || n > most) errors[key] ??= `Enter a whole number from 1 to ${most}.`;
    return n;
  };
  const max_ml = whole("max_ml", 1000);
  const max_bottles = whole("max_bottles", 500);
  const vat_on = text("vat_on") === "yes";
  const typed = text("vat_rate").replace(/\s*%$/, "");
  const vat_rate = typed ? Number(typed) : null;
  if (typed && !(/^\d{1,2}(\.\d{1,2})?$/.test(typed) && vat_rate! > 0)) errors.vat_rate ??= "Enter a percentage, such as 20.";
  else if (vat_on && !typed) errors.vat_rate ??= "Enter the percentage, or turn VAT off.";
  if (vat_on && !text("vat_number")) errors.vat_number ??= "Enter the VAT number, or turn VAT off.";
  if (Object.keys(errors).length) return { errors };
  return {
    site: Object.fromEntries(SITE_KEYS.filter((k) => c[k]).map((k) => [k, c[k]])),
    settings: { legal_name: text("legal_name"), company_number: text("company_number"), vat_on, vat_number: text("vat_number"), vat_rate, invoice_terms: text("invoice_terms"), max_ml, max_bottles },
  };
}
