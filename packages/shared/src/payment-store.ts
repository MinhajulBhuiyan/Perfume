// Payments and invoices for the panel. Server only, with the secret key.
import { check } from "./list-store.ts";
import { BUSINESS_FORM, parseBusiness, type BusinessSettings, type Invoice } from "./invoice.ts";
import type { Payment } from "./payments.ts";
import { checked } from "./site-store.ts";
import { DEFAULTS, SHOP_ADDRESS, type Content, type Errors } from "./site.ts";
import { adminClient as db } from "./supabase.ts";

/** paid: the order is Paid just now. repeat: it already was. unknown: not an order of this shop. wrong: another amount; the order is not Paid. */
export async function payOrder(event: string, p: Payment): Promise<{ order?: number; result: "paid" | "repeat" | "unknown" | "wrong" }> {
  const { data, error } = await db().rpc("pay_order", { the_event: event, p });
  checked(error);
  return data;
}

export async function expireOrder(event: string, key: string) {
  const { error } = await db().rpc("expire_order", { the_event: event, the_key: key });
  checked(error);
}

/** False: the payment is not known here yet. */
export async function refundOrder(event: string, p: Payment, at: string): Promise<boolean> {
  const { data, error } = await db().rpc("refund_order", { the_event: event, the_key: p.key, the_payment: p.payment, pence: p.refunded, the_time: at });
  checked(error);
  return data === true;
}

/** The invoice of an order with this id. */
export async function getInvoice(order: number | string): Promise<Invoice | undefined> {
  const { data, error } = await db().rpc("invoice_of", { the_order: Number(order) });
  checked(error);
  return (data as Invoice | null) ?? undefined;
}

// The email with the invoice ---------------------------------------------------------------------------------

const STUCK = 3 * 60_000; // a server that stopped in the middle

/** Takes the email of one order, so that it is never sent twice at the same time. again: also when it was sent before. */
export async function claimEmail(order: number | string, again: boolean): Promise<boolean> {
  let request = db().from("invoices").update({ email_state: "sending", email_at: new Date().toISOString() }).eq("order_id", order);
  request = again ? request.or(`email_state.neq.sending,email_at.lt.${new Date(Date.now() - STUCK).toISOString()}`) : request.eq("email_state", "waiting");
  const { data, error } = await request.select("id");
  checked(error);
  return !!data?.length;
}

/** problem: empty when it was sent. */
export async function emailDone(order: number | string, problem: string) {
  const { error } = await db().from("invoices").update({ email_state: problem ? "failed" : "sent", email_error: problem.slice(0, 300), email_at: new Date().toISOString() }).eq("order_id", order);
  check(error);
}

export type PaymentProblem = { id: number; number: string; what: string };
/** What the owner must look at. Empty before 0016. */
export async function getPaymentProblems(): Promise<PaymentProblem[]> {
  const old = new Date(Date.now() - 10 * 60_000).toISOString();
  const [odd, mails] = await Promise.all([
    db().from("orders").select("id, number, attention").neq("attention", "").order("id", { ascending: false }).limit(20),
    db().from("invoices").select("email_state, orders!inner(id, number)").or(`email_state.eq.failed,and(email_state.in.(waiting,sending),issued_at.lt.${old})`).order("id", { ascending: false }).limit(20),
  ]);
  if (odd.error?.code === "42703" || mails.error?.code === "PGRST205") return [];
  check(odd.error ?? mails.error);
  const orders = (mails.data ?? []) as unknown as { orders: { id: number; number: string } }[];
  return [...(odd.data ?? []).map((o) => ({ id: o.id, number: o.number, what: o.attention })), ...orders.map(({ orders: o }) => ({ ...o, what: "The email with the invoice was not sent." }))];
}

/** The owner has looked at it. */
export async function clearAttention(order: string) {
  const { error } = await db().from("orders").update({ attention: "" }).eq("id", order);
  check(error);
}

// The page "Business and invoices" -----------------------------------------------------------------------------

const SETTINGS = "legal_name, company_number, vat_on, vat_number, vat_rate, invoice_terms, max_ml, max_bottles";

export async function getBusinessForm(): Promise<Content> {
  const [site, settings] = await Promise.all([db().from("site").select("content").eq("part", "business").maybeSingle(), db().from("shop_settings").select(SETTINGS).single()]);
  if (settings.error?.code === "42703") checked({ code: "PGRST205", message: "" }); // 0016 did not run
  checked(site.error ?? settings.error);
  const s = settings.data as unknown as BusinessSettings;
  const all = { ...(site.data?.content as Content | undefined), ...s, vat_on: s.vat_on ? "yes" : "" } as Record<string, unknown>;
  return Object.fromEntries(BUSINESS_FORM.flatMap((part) => part.fields).map((f) => [f.key, String(all[f.key] ?? "")]));
}

export async function saveBusinessForm(input: Record<string, unknown>): Promise<Errors | undefined> {
  const parsed = parseBusiness(input);
  if (parsed.errors) return parsed.errors;
  const { error } = await db().rpc("save_business", { site: parsed.site, settings: parsed.settings });
  checked(error);
}

/** What an invoice looks like with the details of now. Nothing is saved. */
export async function exampleInvoice(): Promise<Invoice> {
  const c = await getBusinessForm();
  const now = new Date().toISOString();
  const address = ["Customer name", "1 Example Street", "Town", "SW1A 1AA"];
  const rate = c.vat_on === "yes" ? Number(c.vat_rate) : 0;
  const vat = Math.round((24.95 * rate * 100) / (100 + rate)) / 100;
  return {
    number: "INV-00000", issued_at: now, order: "SP-0000",
    seller: { legal_name: c.legal_name, trading_name: c.name || DEFAULTS.name, address: c.address, email: c.email, phone: c.phone, company_number: c.company_number, vat_number: rate ? c.vat_number : "" },
    customer: { name: "Customer name", email: "customer@example.com", phone: "07000 000000" }, billing: address, delivery: address,
    items: [{ name: "Example perfume", brand: "Example brand", size: "100 ml", qty: 2, price: 10, total: 20 }],
    subtotal: 20, discount: 0, delivery_name: "Example delivery", delivery_price: 4.95, total: 24.95, paid: 24.95, paid_at: now, method: "Visa ending 0000",
    vat: rate ? { rate, net: 24.95 - vat, amount: vat } : null,
    terms: c.invoice_terms, terms_link: `${SHOP_ADDRESS}/terms`, returns_link: `${SHOP_ADDRESS}/returns`, refunded: 0, refunded_at: null,
  };
}
