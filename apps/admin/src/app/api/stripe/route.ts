import { after } from "next/server";
import { expireOrder, payOrder, refundOrder } from "@perfume/shared/server";
import { payMode, readMessage, readPayment } from "@perfume/shared/payments";
import { sendInvoice } from "@/lib/mailer";

// Messages from Stripe. There is no login here: only a message with a valid signature of Stripe counts.
// Any other answer than 2xx: Stripe sends the message again later, for three days.

export const maxDuration = 60;

const MOST = 1_000_000; // letters; a real message is far smaller
const idOf = (v: string | { id: string } | null) => (typeof v === "string" ? v : v?.id);
const isKey = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);

export async function POST(request: Request) {
  if (!payMode() || !process.env.STRIPE_WEBHOOK_SECRET) {
    console.error("[stripe] Not ready: STRIPE_SECRET_KEY or STRIPE_WEBHOOK_SECRET is missing");
    return new Response("Not ready", { status: 503 });
  }
  if (Number(request.headers.get("content-length")) > MOST) return new Response("Too large", { status: 413 });
  const message = readMessage(await request.text(), request.headers.get("stripe-signature") ?? "");
  if (!message) return new Response("No valid signature", { status: 400 });
  try {
    switch (message.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const session = message.data.object;
        const id = idOf(session.payment_intent);
        if (session.payment_status !== "paid" || !id) break;
        const payment = await readPayment(id);
        if (!isKey(payment.key)) break; // not from this shop
        const { order, result } = await payOrder(message.id, payment);
        if (result === "unknown" || result === "wrong") console.error(`[stripe] LOOK AT THIS: payment ${payment.payment} is ${result === "wrong" ? "another amount than its order" : "for an order that is not in this database"}`);
        // Also after a repeat: the first time may have stopped before the email. It is never sent twice.
        if (order && (result === "paid" || result === "repeat")) after(() => sendInvoice(order));
        break;
      }
      case "checkout.session.expired": {
        const key = message.data.object.metadata?.key;
        if (isKey(key)) await expireOrder(message.id, key);
        break;
      }
      case "charge.refunded":
      case "refund.created":
      case "refund.updated":
      case "refund.failed": {
        const id = idOf(message.data.object.payment_intent);
        if (!id) break;
        const payment = await readPayment(id);
        if (isKey(payment.key) && !(await refundOrder(message.id, payment, new Date(message.created * 1000).toISOString()))) return new Response("The payment is not known yet", { status: 409 });
        break;
      }
    }
  } catch (error) {
    console.error(`[stripe] NOT DONE: ${message.type} ${message.id}. Stripe sends it again. Reason: ${error instanceof Error ? error.message : "unknown error"}`);
    return new Response("Try again", { status: 500 });
  }
  return Response.json({ received: true });
}
