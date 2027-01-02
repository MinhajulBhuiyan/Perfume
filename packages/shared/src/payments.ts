// Payment by card with Stripe. Server only. The shop opens the payment page; only the message from Stripe to the panel makes an order Paid.
import "server-only";
import Stripe from "stripe";
import type { SeenOrder } from "./orders.ts";

/** Which key is there. A real key counts only together with STRIPE_LIVE=yes, so that nobody takes real money by accident. */
export function payMode(): "test" | "live" | undefined {
  const kind = process.env.STRIPE_SECRET_KEY?.match(/^[sr]k_(test|live)_/)?.[1] as "test" | "live" | undefined;
  return kind === "live" && process.env.STRIPE_LIVE !== "yes" ? undefined : kind;
}

let made: { key: string; stripe: Stripe } | undefined;
function client() {
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  if (!payMode()) throw new Error("STRIPE_SECRET_KEY is missing, or it is a real key without STRIPE_LIVE=yes");
  if (made?.key !== key) made = { key, stripe: new Stripe(key, { timeout: 10_000, maxNetworkRetries: 2, telemetry: false }) };
  return made.stripe;
}

const MINUTE = 60_000;
/** The payment page closes this long before the bottles are given back. */
const BEFORE = 10 * MINUTE;
/** Stripe does not make a page that is open for a shorter time. One minute extra for the way there. */
const SHORTEST = 31 * MINUTE;

export type PayPage = { id: string; url?: string; state: "open" | "complete" | "expired" };
const asPage = (s: Stripe.Checkout.Session): PayPage => ({ id: s.id, url: s.url ?? undefined, state: (s.status ?? "open") as PayPage["state"] });

/** Makes the payment page of an order. Asked twice, it is the same page. Nothing when there is not enough time left for it. */
export async function makePayPage(key: string, order: SeenOrder, site: string): Promise<PayPage | undefined> {
  const end = Date.parse(order.pay_before ?? "") - BEFORE;
  if (!(end - Date.now() >= SHORTEST)) return;
  const pence = (pounds: number) => Math.round(pounds * 100);
  const item = (name: string, pounds: number, quantity = 1) => ({ quantity, price_data: { currency: "gbp", unit_amount: pence(pounds), product_data: { name: name.slice(0, 250) } } });
  const items = order.items.map((i) => item(`${i.brand && !i.name.toLowerCase().includes(i.brand.toLowerCase()) ? `${i.brand} ` : ""}${i.name}, ${i.units > 1 ? `${i.units} × ` : ""}${i.ml} ml`, i.price, i.qty));
  if (order.delivery_price) items.push(item(`Delivery: ${order.delivery_name}`, order.delivery_price));
  const sum = items.reduce((n, i) => n + i.quantity * i.price_data.unit_amount, 0);
  const about = { key, order: order.number, site };
  return asPage(
    await client().checkout.sessions.create(
      {
        mode: "payment",
        allowed_payment_method_types: ["card"], // also Apple Pay and Google Pay, where the customer has them
        wallet_options: { link: { display: "never" } },
        adaptive_pricing: { enabled: false }, // always pounds
        line_items: sum === pence(order.total) ? items : [item(`Order ${order.number}`, order.total)],
        customer_email: order.email,
        client_reference_id: order.number,
        metadata: about,
        payment_intent_data: { metadata: about, description: `Order ${order.number}` },
        expires_at: Math.floor(end / 1000),
        success_url: `${site}/order/${key}?paid=1`,
        cancel_url: `${site}/order/${key}/cancel`,
        locale: "en-GB",
        submit_type: "pay",
      },
      { idempotencyKey: `order-${key}` },
    ),
  );
}

export const readPayPage = async (id: string) => asPage(await client().checkout.sessions.retrieve(id));

/** Closes a payment page, so that nobody can pay there any more. complete: too late, it is paid. */
export async function closePayPage(id: string): Promise<PayPage["state"]> {
  try {
    return asPage(await client().checkout.sessions.expire(id)).state;
  } catch (error) {
    if (!(error instanceof Stripe.errors.StripeInvalidRequestError)) throw error;
    const { state } = await readPayPage(id); // it was closed or paid already
    if (state === "open") throw error;
    return state;
  }
}

// What Stripe tells the panel ------------------------------------------------------------------------------

export type Payment = { key?: string; site: string; payment: string; amount: number; currency: string; method: string; at: string; refunded: number };
const BRANDS: Record<string, string> = { visa: "Visa", mastercard: "Mastercard", amex: "American Express", discover: "Discover", diners: "Diners Club", jcb: "JCB", unionpay: "UnionPay" };
const WALLETS: Record<string, string> = { apple_pay: "Apple Pay", google_pay: "Google Pay" };

/** Asks Stripe itself what was paid, how, and how much went back. A refund that did not work does not count. */
export async function readPayment(id: string): Promise<Payment> {
  const [p, refunds] = await Promise.all([client().paymentIntents.retrieve(id, { expand: ["latest_charge"] }), client().refunds.list({ payment_intent: id, limit: 100 })]);
  const charge = typeof p.latest_charge === "object" ? p.latest_charge : null;
  const card = charge?.payment_method_details?.card;
  const wallet = WALLETS[card?.wallet?.type ?? ""];
  return {
    key: p.metadata.key,
    site: p.metadata.site ?? "",
    payment: p.id,
    amount: p.amount_received,
    currency: p.currency,
    method: card ? `${BRANDS[card.brand ?? ""] ?? "card"} ending ${card.last4}${wallet ? ` with ${wallet}` : ""}` : "card",
    at: new Date((charge?.created ?? p.created) * 1000).toISOString(),
    refunded: refunds.data.reduce((sum, r) => (r.status === "failed" || r.status === "canceled" ? sum : sum + r.amount), 0),
  };
}

/** The message, only when it is really from Stripe and for this kind of key. */
export function readMessage(body: string, signature: string): Stripe.Event | undefined {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !signature) return;
  try {
    const event = client().webhooks.constructEvent(body, signature, secret);
    return event.livemode === (payMode() === "live") ? event : undefined;
  } catch {
    return;
  }
}
