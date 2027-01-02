// Remembers in this browser which bag is being paid for.
import type { CartLine } from "./cart";

export type Paying = { key: string; attempt: string; content: string; lines: CartLine[] };
const NAME = "sporshiya-paying";

export function readPaying(): Paying | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(NAME) ?? "null");
    return saved && typeof saved.key === "string" && Array.isArray(saved.lines) ? saved : undefined;
  } catch {
    return;
  }
}
export function keepPaying(paying?: Paying) {
  try {
    if (paying) localStorage.setItem(NAME, JSON.stringify(paying));
    else localStorage.removeItem(NAME);
  } catch {} // a browser that keeps nothing: the bag stays as it is
}
