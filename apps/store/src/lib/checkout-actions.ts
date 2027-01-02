"use server";
// Placing an order. The browser's words are only tidied up here; the database checks them and decides on prices and stock.
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { shopPlaceOrder } from "@perfume/shared/server";
import type { OrderInput, Placed } from "@perfume/shared/orders";
import { askTwice } from "./ask";

const text = (v: unknown) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 300) : "");
const whole = (v: unknown) => (Number.isInteger(v) && Math.abs(v as number) <= 100_000 ? (v as number) : 0);

/** The visitor's internet address, scrambled. Vercel writes it in this header itself. Empty when it is not known. */
async function visitor() {
  const address = (await headers()).get("x-forwarded-for")?.split(",")[0].trim();
  return address ? createHash("sha256").update(`visitor ${address}`).digest("hex").slice(0, 32) : "";
}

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
    return await askTwice(() => shopPlaceOrder(order));
  } catch (error) {
    console.error(`[shop] NOT PLACED: an order. Reason: ${error instanceof Error ? error.message : "unknown error"}`);
    return { failed: true };
  }
}
