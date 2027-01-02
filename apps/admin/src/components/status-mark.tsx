import type { OrderStatus } from "@perfume/shared/orders";

const ended: OrderStatus[] = ["Cancelled", "Returned", "Refunded"];

/** The status of an order. Dark: paid and still to be sent. */
export function StatusMark({ status }: { status: OrderStatus }) {
  const look = status === "Paid" || status === "Processing" ? "bg-brown text-cream" : ended.includes(status) ? "border border-line text-ink-soft" : "bg-blush";
  return <span className={`inline-block rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap ${look}`}>{status}</span>;
}
