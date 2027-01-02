"use server";
// Placing an order. The browser's words are only tidied up here; the database checks them and decides on prices and stock.
import { saveAddress, shopPlaceOrder } from "@perfume/shared/server";
import type { OrderInput, Placed } from "@perfume/shared/orders";
import { loginToken } from "./account";
import { askTwice } from "./ask";
import { visitor } from "./visitor";

const text = (v: unknown) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 300) : "");
const whole = (v: unknown) => (Number.isInteger(v) && Math.abs(v as number) <= 100_000 ? (v as number) : 0);

export async function placeOrder(input: OrderInput): Promise<Placed & { failed?: boolean }> {
  if (!input || typeof input !== "object" || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(input.attempt) || !Number.isFinite(input.total) || !Array.isArray(input.lines)) return { failed: true };
  try {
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
      lines: input.lines.slice(0, 100).map((l) => ({ slug: text(l?.slug), ml: whole(l?.ml), units: whole(l?.units), qty: whole(l?.qty) })),
    };
    // Twice is safe: one attempt is never more than one order.
    const login = await loginToken();
    const placed = await askTwice(() => shopPlaceOrder(order, login));
    // The order is there, also when its address cannot be kept.
    if (placed.key && login && input.save === true) await saveAddress(login, null, order).catch((error) => console.error(`[shop] ACCOUNT: an address was not kept. Reason: ${error instanceof Error ? error.message : "unknown error"}`));
    return placed;
  } catch (error) {
    console.error(`[shop] NOT PLACED: an order. Reason: ${error instanceof Error ? error.message : "unknown error"}`);
    return { failed: true };
  }
}
