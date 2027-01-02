"use client";
// The bag is emptied only when its order is paid, so that a customer who comes back still has it.
import { useEffect } from "react";
import { useCart } from "./cart";
import { keepPaying, readPaying } from "./paying-store";

/** Takes what is paid out of the bag, once. */
export function emptyPaid(key: string) {
  const paying = readPaying();
  if (paying?.key !== key) return;
  keepPaying();
  const { lines, setQty } = useCart.getState();
  for (const p of paying.lines) {
    const line = lines.find((l) => l.slug === p.slug && l.ml === p.ml && (l.units ?? 1) === (p.units ?? 1));
    if (line) setQty(line, line.qty - p.qty);
  }
}

/** On the page of an order that is paid. */
export function EmptyPaid({ orderKey }: { orderKey: string }) {
  const ready = useCart((s) => s.ready);
  useEffect(() => {
    if (ready) emptyPaid(orderKey);
  }, [ready, orderKey]);
  return null;
}
