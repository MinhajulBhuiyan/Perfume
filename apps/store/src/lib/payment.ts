import "server-only";
import { headers } from "next/headers";
import type { OrderStatus } from "@perfume/shared/orders";
import { closePayPage, makePayPage, readPayPage } from "@perfume/shared/payments";
import { shopGiveUp, shopOrder, shopPayPage } from "@perfume/shared/server";
import { askTwice } from "./ask";

// The way to the payment page and back. An order becomes Paid somewhere else: by Stripe's message to the operator panel.

export const isKey = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);

/** The address of this shop, as the customer has it open. */
async function shopAddress() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  return `${h.get("x-forwarded-proto") ?? (/^localhost(:|$)/.test(host) ? "http" : "https")}://${host}`;
}

/** url: where the customer pays. Otherwise what the order is, or "closed" when its payment page is over. Throws when Stripe or the database does not answer. */
export async function startPayment(key: string): Promise<{ url: string } | { url?: undefined; status: OrderStatus | "closed" | "none" }> {
  const order = await askTwice(() => shopOrder(key));
  if (!order) return { status: "none" };
  if (order.status !== "Awaiting payment") return { status: order.status };
  const kept = await shopPayPage(key);
  let page = kept ? await readPayPage(kept) : await makePayPage(key, order, await shopAddress());
  // An answer that was given before: is the page still open?
  if (page && !kept) page = await readPayPage((await shopPayPage(key, page.id)) || page.id);
  return page?.state === "open" && page.url ? { url: page.url } : { status: page?.state === "complete" ? "Paid" : "closed" };
}

/** Closes the payment page and gives the bottles back. Gives what the order is now: "Paid" also when Stripe has the money and its message is still on the way. */
export async function giveUp(key: string): Promise<OrderStatus | null> {
  const page = await shopPayPage(key);
  if (page && (await closePayPage(page)) === "complete") return "Paid";
  return shopGiveUp(key);
}
