"use server";
// Placing an order. The browser's words are only tidied up here; the database checks them and decides on prices and stock.
import { saveAddress, shopOrder, shopPlaceOrder } from "@perfume/shared/server";
import type { BillingAddress, OrderInput, Placed } from "@perfume/shared/orders";
import { payMode } from "@perfume/shared/payments";
import { loginToken } from "./account";
import { askTwice } from "./ask";
import { giveUp, isKey, startPayment } from "./payment";
import { visitor } from "./visitor";

const text = (v: unknown) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 300) : "");
const whole = (v: unknown) => (Number.isInteger(v) && Math.abs(v as number) <= 100_000 ? (v as number) : 0);

const reason = (error: unknown) => (error instanceof Error ? error.message : "unknown error");
const addressOf = (a: BillingAddress) => ({ name: text(a.name), address1: text(a.address1), address2: text(a.address2), town: text(a.town), county: text(a.county), postcode: text(a.postcode) });

/**
 * url: where the customer pays. A key without it: the order is there, but the payment page did not open.
 * paid: this is the key of the order before, which is paid already. over: this order was cancelled in the meantime, so the browser asks for a new one.
 */
type Answer = Placed & { failed?: boolean; url?: string; paid?: boolean; over?: boolean };

export async function placeOrder(input: OrderInput): Promise<Answer> {
  if (!input || typeof input !== "object" || !isKey(input.attempt) || !Number.isFinite(input.total) || !Array.isArray(input.lines)) return { failed: true };
  if (!payMode()) {
    console.error("[shop] NOT PLACED: an order. Reason: STRIPE_SECRET_KEY is missing, or it is a real key without STRIPE_LIVE=yes");
    return { closed: true };
  }
  try {
    // The customer came back and changed something. The bottles of the order before are free again, also for this order.
    if (isKey(input.previous)) {
      const before = await giveUp(input.previous).catch((error) => console.error(`[shop] NOT CANCELLED: the order before. Reason: ${reason(error)}`));
      if (before && before !== "Cancelled" && before !== "Awaiting payment") return { key: input.previous, paid: true };
    }
    const order = {
      attempt: input.attempt,
      visitor: await visitor(),
      name: text(input.name),
      email: text(input.email),
      phone: text(input.phone),
      address1: text(input.address1),
      address2: text(input.address2),
      town: text(input.town),
      county: text(input.county),
      postcode: text(input.postcode),
      delivery: text(input.delivery),
      total: input.total,
      terms: input.terms === true,
      billing: input.billing && typeof input.billing === "object" ? addressOf(input.billing) : undefined,
      lines: input.lines.slice(0, 100).map((l) => ({ slug: text(l?.slug), ml: whole(l?.ml), units: whole(l?.units), qty: whole(l?.qty) })),
    };
    // Twice is safe: one attempt is never more than one order.
    const login = await loginToken();
    const placed = await askTwice(() => shopPlaceOrder(order, login));
    // The order is there, also when its address cannot be kept.
    if (placed.key && login && input.save === true) await saveAddress(login, null, order).catch((error) => console.error(`[shop] ACCOUNT: an address was not kept. Reason: ${reason(error)}`));
    if (!placed.key) return placed;
    const pay = await payOrder(placed.key);
    return { ...placed, url: pay.url, over: pay.status === "Cancelled" };
  } catch (error) {
    console.error(`[shop] NOT PLACED: an order. Reason: ${reason(error)}`);
    return { failed: true };
  }
}

/** Opens the payment page of an order that is there. Nothing at all: it did not work. */
export async function payOrder(key: string): Promise<{ url?: string; status?: string }> {
  if (!isKey(key)) return {};
  return startPayment(key).catch((error) => {
    console.error(`[shop] NO PAYMENT PAGE: for an order. Reason: ${reason(error)}`);
    return {};
  });
}

/** Is the order that this browser was paying for paid by now? */
export async function isPaid(key: string): Promise<boolean> {
  return isKey(key) && !!(await shopOrder(key).catch(() => null))?.paid_at;
}
