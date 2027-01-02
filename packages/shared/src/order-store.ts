// Orders, customers and checkout settings for the panel. Server only, with the secret key.
import { check, ListError } from "./list-store.ts";
import { addUp, type CheckoutState, type CustomerRow, type Dashboard, type FullOrder, type OrderRow, type OrderStatus } from "./orders.ts";
import { adminClient as db, likeText } from "./supabase.ts";

type Page = { q?: string; page?: number; perPage?: number };
const range = (page: number, perPage: number) => [(page - 1) * perPage, page * perPage - 1] as const;

export async function findOrders({ q = "", status = "", customer = "", page = 1, perPage = 50 }: Page & { status?: string; customer?: string }): Promise<{ orders: OrderRow[]; total: number }> {
  let request = db().from("orders").select("id, number, status, created_at, name, email, postcode, total, order_items(qty)", { count: "exact" });
  if (q.trim()) request = request.like("search", likeText(q.toLowerCase()));
  if (status) request = request.eq("status", status);
  if (customer) request = request.eq("customer_id", customer);
  const { data, count, error, status: answer } = await request.order("id", { ascending: false }).range(...range(page, perPage));
  if (answer !== 416) check(error); // a page past the end is simply empty
  return { orders: (data ?? []).map(({ order_items, ...o }) => ({ ...o, items: order_items.reduce((n, i) => n + i.qty, 0) })) as OrderRow[], total: count ?? 0 };
}

const ORDER = "id, number, key, status, created_at, pay_before, customer_id, name, email, phone, address1, address2, town, county, postcode, delivery_name, subtotal, discount, delivery_price, total, vat_rate, vat_included, tracking_number, notes, items:order_items(id, name, brand, ml, units, sku, image, price, qty, product_id, stock_state), events:order_events(id, at, status, who)";
const PAYMENT = ", billing, terms_accepted_at, paid_at, payment_method, payment_page, payment_id, refunded, refunded_at, attention, invoice:invoices(number, email_state, email_error, email_at)";

export async function getOrder(id: string): Promise<FullOrder | undefined> {
  const read = (what: string) => db().from("orders").select(what)
    .eq("id", id).order("id", { referencedTable: "items" }).order("id", { referencedTable: "events" }).maybeSingle();
  let { data, error } = await read(ORDER + PAYMENT);
  if (error && ["42703", "PGRST200"].includes(error.code)) ({ data, error } = await read(ORDER)); // 0016 did not run
  check(error);
  if (!data) return;
  const order = data as unknown as FullOrder;
  const next = await db().rpc("order_next", { status: order.status, sent: order.items.some((i) => i.stock_state === "sent") });
  check(next.error);
  // Paid and Refunded come from Stripe, never from a button.
  return { ...order, next: (next.data as OrderStatus[]).filter((s) => s !== "Paid" && s !== "Refunded") };
}

/** Changes the status, and the stock with it. seen: the status that was on the screen. */
export async function setOrderStatus(id: string, seen: OrderStatus, status: OrderStatus, restock: boolean) {
  const { error } = await db().rpc("set_order_status", { the_order: Number(id), seen, new_status: status, restock });
  check(error);
}

export async function saveOrderNotes(id: string, tracking: string, notes: string) {
  const { data, error } = await db().from("orders").update({ tracking_number: tracking, notes }).eq("id", id).select("id");
  check(error);
  if (!data?.length) throw new ListError("This order is not in the database.");
}

const PAID: OrderStatus[] = ["Paid", "Processing", "Shipped", "Delivered"];

export async function findCustomers({ q = "", page = 1, perPage = 50 }: Page): Promise<{ customers: CustomerRow[]; total: number }> {
  let request = db().from("customers").select("id, name, email, phone, last_order_at, orders(total, status)", { count: "exact" });
  if (q.trim()) request = request.like("search", likeText(q.toLowerCase()));
  const { data, count, error, status } = await request.order("last_order_at", { ascending: false }).order("id").range(...range(page, perPage));
  if (status !== 416) check(error);
  return { customers: (data ?? []).map(({ orders, ...c }) => ({ ...c, orders: orders.length, spent: addUp(orders.filter((o) => PAID.includes(o.status)).map((o) => o.total)) })), total: count ?? 0 };
}

export async function getCheckoutState(): Promise<CheckoutState> {
  const { data, error } = await db().rpc("checkout_state");
  check(error);
  return data as CheckoutState;
}

/** Every number of the dashboard in one question. The days are like "2027-01-02", and both are included. */
export async function getDashboard(from: string, to: string): Promise<Dashboard> {
  const { data, error } = await db().rpc("dashboard", { from_day: from, to_day: to });
  check(error);
  return data as Dashboard;
}

/** The switch or the rules. The database refuses to open checkout while something that it needs is missing. */
export async function saveCheckout(row: Partial<Pick<CheckoutState, "checkout_open" | "accounts_open" | "google_open" | "hold_minutes" | "max_unpaid" | "max_items" | "not_delivered">>) {
  const { error } = await db().from("shop_settings").update(row).eq("only_row", true);
  check(error);
}

/** Adds a delivery method (id null) or changes one. */
export async function saveMethod(id: string | null, row: Record<string, unknown>) {
  const { data, error } = await (id ? db().from("delivery_methods").update(row).eq("id", id) : db().from("delivery_methods").insert(row)).select("id");
  check(error);
  if (!data?.length) throw new ListError("This delivery method was deleted in the meantime.");
}

/** Orders keep the name and price of a deleted method. */
export async function removeMethod(id: string) {
  const { error } = await db().from("delivery_methods").delete().eq("id", id);
  check(error);
}
