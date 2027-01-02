// Customer accounts: what the browser may know. The rules are in the database (supabase/migrations/0012_accounts.sql).
import type { OrderStatus, SeenOrder } from "./orders.ts";

export type Address = { id: number; name: string; address1: string; address2: string; town: string; county: string; postcode: string; usual: boolean };
export type Account = { email: string; name: string; phone: string; addresses: Address[] };
export type MyOrders = { total: number; orders: { number: string; status: OrderStatus; created_at: string; total: number; items: number }[] };
export type MyOrder = SeenOrder & { steps: { status: OrderStatus; at: string }[] };

/** The answer after saving. Nothing wrong: it is saved. out: the customer is not logged in any more. */
export type Saved = { errors?: Record<string, string>; out?: boolean };

/** Supabase takes at most 72. */
export const PASSWORD = { least: 8, most: 72 };
export const passwordProblem = (v: string) =>
  v.length < PASSWORD.least ? `Use at least ${PASSWORD.least} letters, numbers or signs.` : new TextEncoder().encode(v).length > PASSWORD.most ? "This password is too long." : "";
