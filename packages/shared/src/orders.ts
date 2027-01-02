// Orders and delivery: what both apps need. Prices, totals, stock and which status can follow are decided in the
// database (supabase/migrations/0010_orders.sql).

export const ORDER_STATUSES = ["Awaiting payment", "Paid", "Processing", "Shipped", "Delivered", "Cancelled", "Returned", "Refunded"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const isStatus = (v: unknown): v is OrderStatus => ORDER_STATUSES.includes(v as OrderStatus);

/** A way of delivery that a customer can choose. */
export type Delivery = { id: number; name: string; note: string; price: number; free_over: number | null };
/** accounts: customers can have an account. Not there while the database does not know accounts. */
export type Checkout = { accounts?: boolean; google?: boolean; max_ml?: number; max_bottles?: number } & ({ open: false } | { open: true; methods: Delivery[]; hold_minutes: number; vat_rate: number | null });

/** What the delivery costs for items of this price. Only to show it: the database works it out again. */
export const deliveryCost = (d: Delivery, items: number) => (d.free_over !== null && items >= d.free_over ? 0 : d.price);

/** Pounds added up without the small errors of decimals. */
export const addUp = (amounts: number[]) => Math.round(amounts.reduce((sum, n) => sum + n * 100, 0)) / 100;

export type OrderLine = { name: string; brand: string; ml: number; units: number; image: string; price: number; qty: number };

/** An order as its customer sees it. */
export type SeenOrder = {
  number: string;
  status: OrderStatus;
  created_at: string;
  pay_before: string | null;
  name: string;
  email: string;
  phone: string;
  address: string[];
  delivery_name: string;
  subtotal: number;
  discount: number;
  delivery_price: number;
  total: number;
  vat_rate: number | null;
  vat_included: number | null;
  tracking_number: string;
  items: OrderLine[];
  // Not there before 0016.
  billing?: string[] | null; // nothing: the same as the delivery address
  paid_at?: string | null;
  payment_method?: string;
  refunded?: number;
  refunded_at?: string | null;
  invoice?: string | null; // its number
};

export type BillingAddress = { name: string; address1: string; address2: string; town: string; county: string; postcode: string };

/** What the checkout sends. */
export type OrderInput = {
  attempt: string;
  name: string;
  email: string;
  phone: string;
  address1: string;
  address2: string;
  town: string;
  county: string;
  postcode: string;
  delivery: string;
  total: number; // what the customer saw: only compared, never used
  lines: { slug: string; ml: number; units: number; qty: number }[];
  save?: boolean; // keep the address in the account
  terms: boolean; // the customer accepts the Terms and Returns policy
  billing?: BillingAddress; // only when it is another address
  previous?: string; // the key of an order that this one replaces, when it is not paid
};
/** key: the order is placed. Otherwise nothing was saved, and this is why. */
export type Placed = { key?: string; closed?: boolean; errors?: Record<string, string>; bag?: string[]; total?: number };

/** A day and time in the UK, such as "2 Jan 2027, 14:05". */
export const ukTime = (iso: string) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/London" }).format(new Date(iso));

// For the panel --------------------------------------------------------------------------------------

export type OrderRow = { id: number; number: string; status: OrderStatus; created_at: string; name: string; email: string; postcode: string; total: number; items: number };
export type FullOrder = Omit<SeenOrder, "address" | "items" | "billing" | "invoice"> & {
  billing?: BillingAddress | null;
  terms_accepted_at?: string | null;
  payment_page?: string;
  payment_id?: string | null;
  attention?: string; // something about the payment that the owner must look at
  invoice?: { number: string; email_state: "waiting" | "sending" | "sent" | "failed"; email_error: string; email_at: string | null } | null;
  id: number;
  key: string;
  customer_id: number;
  address1: string;
  address2: string;
  town: string;
  county: string;
  postcode: string;
  notes: string;
  items: (OrderLine & { id: number; sku: string; product_id: string | null; stock_state: "none" | "reserved" | "sent" })[];
  events: { id: number; at: string; status: OrderStatus; who: "customer" | "owner" | "time" | "payment" }[];
  next: OrderStatus[]; // what it can become now
};
export type CustomerRow = { id: number; name: string; email: string; phone: string; last_order_at: string; orders: number; spent: number };

export type DeliveryMethod = Omit<Delivery, "price"> & { price: number | null; active: boolean; position: number };
export type CheckoutState = {
  checkout_open: boolean;
  hold_minutes: number;
  max_unpaid: number;
  max_items: number;
  not_delivered: string[];
  vat_rate: number | null;
  last_cancel_run: string | null;
  accounts_open?: boolean; // not there before 0012
  google_open?: boolean; // not there before 0013
  running: boolean; // the automatic cancellation
  for_sale: number;
  uncounted: number;
  too_large?: number; // sizes over the parcel limits. This and the next one are not there before 0016
  missing?: string[]; // what checkout still needs
  methods: DeliveryMethod[];
};

/** What was sold most: how many, and the money for it without delivery. */
export type Best = { name: string; qty: number; money: number };
/** What each number means: supabase/migrations/0011_dashboard.sql. */
export type Dashboard = {
  orders: number;
  paid_orders: number;
  sales: number;
  revenue: number;
  average: number | null; // null: no sales
  statuses: Partial<Record<OrderStatus, number>>;
  best_products: Best[];
  best_brands: Best[];
  best_regions: Best[];
  customers: number;
  products: number;
  active_products: number;
  stock: { out: number; low: number; uncounted: number };
  recent_orders: Omit<OrderRow, "email" | "postcode" | "items">[];
  recent_customers: Pick<CustomerRow, "id" | "name" | "email" | "last_order_at">[];
};

type Errors = Record<string, string>;
const words = (v: unknown, most: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, most) : "");
const amount = (v: string) => (/^\d{1,5}(\.\d{1,2})?$/.test(v) ? Number(v) : NaN);

/** A delivery method as it is typed in the panel. */
export function parseMethod(input: Record<string, unknown>) {
  const errors: Errors = {};
  const name = words(input.name, 80);
  const price = words(input.price, 20).replace(/^£\s*/, "");
  const free = words(input.free_over, 20).replace(/^£\s*/, "");
  const position = words(input.position, 10) || "1";
  const active = input.active === "yes";
  if (!name) errors.name = "Enter a name, such as Standard delivery.";
  if (price && Number.isNaN(amount(price))) errors.price = "Enter pounds, such as 3.95. Use 0 for free.";
  if (!price && active) errors.price = "Enter the price before you make it active. Use 0 for free.";
  if (free && !(amount(free) > 0)) errors.free_over = "Leave empty, or enter pounds, such as 50.";
  if (!/^\d{1,3}$/.test(position)) errors.position = "Enter a whole number.";
  if (Object.keys(errors).length) return { errors };
  return { row: { name, note: words(input.note, 120), price: price ? amount(price) : null, free_over: free ? amount(free) : null, active, position: Number(position) } };
}

/** The checkout rules as they are typed in the panel. */
export function parseSettings(input: Record<string, unknown>) {
  const errors: Errors = {};
  const whole = (key: string, least: number, most: number) => {
    const n = Number(words(input[key], 10) || NaN);
    if (!Number.isInteger(n) || n < least || n > most) errors[key] = `Enter a whole number from ${least} to ${most}.`;
    return n;
  };
  const row = {
    hold_minutes: whole("hold_minutes", 45, 1440),
    max_unpaid: whole("max_unpaid", 1, 20),
    max_items: whole("max_items", 1, 500),
    not_delivered: [...new Set(words(input.not_delivered, 300).toUpperCase().split(/[\s,;]+/).filter(Boolean))],
  };
  if (row.not_delivered.some((a) => !/^[A-Z]{1,2}$/.test(a))) errors.not_delivered = "Enter only the first letters of the postcodes, such as JE, GY, IM.";
  return Object.keys(errors).length ? { errors } : { row };
}
