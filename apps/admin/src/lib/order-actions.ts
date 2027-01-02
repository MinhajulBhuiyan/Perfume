"use server";
// Every action here checks the session itself: they can be called without using the pages.
import { revalidatePath } from "next/cache";
import { clearAttention, getOrder, ListError, removeMethod, saveCheckout, saveMethod, saveOrderNotes, setOrderStatus } from "@perfume/shared/server";
import { isStatus, parseMethod, parseSettings } from "@perfume/shared/orders";
import { closePayPage, payMode } from "@perfume/shared/payments";
import { sendInvoice } from "./mailer";
import { requireSession } from "./session";

type Errors = Record<string, string>;
const isId = (v: unknown): v is string => typeof v === "string" && /^\d{1,15}$/.test(v);
const OLD = "This page is out of date. Reload it.";

/** Runs a change and shows the newest data. Gives a message when it was not saved. */
async function change(what: () => Promise<void>): Promise<string | undefined> {
  let problem: string | undefined;
  try {
    await what();
  } catch (error) {
    if (error instanceof ListError) problem = error.message;
    else {
      console.error("Database write failed:", error instanceof Error ? error.message : "");
      problem = "The database could not be reached. Nothing was saved. Try again.";
    }
  }
  revalidatePath("/", "layout");
  return problem;
}

/** seen: the status on the screen. When it is not the newest any more, nothing is changed. */
export async function changeStatus(id: string, seen: string, status: string, restock: boolean) {
  await requireSession();
  if (!isId(id) || !isStatus(seen) || !isStatus(status)) return OLD;
  return change(async () => {
    // First the payment page: otherwise the customer could still pay for an order that is cancelled.
    if (seen === "Awaiting payment" && status === "Cancelled") {
      const page = (await getOrder(id))?.payment_page;
      if (page && payMode()) {
        const state = await closePayPage(page).catch((error) => {
          console.error("Stripe did not close a payment page:", error instanceof Error ? error.message : "");
          throw new ListError("Stripe did not answer, so the order is not cancelled. Try again.");
        });
        if (state === "complete") throw new ListError("The customer has just paid for this order. Reload this page in a minute.");
      }
    }
    await setOrderStatus(id, seen, status, restock === true);
  });
}

/** Sends the order confirmation with the invoice, also when it was sent before. */
export async function sendInvoiceAgain(id: string) {
  await requireSession();
  if (!isId(id)) return OLD;
  const problem = await sendInvoice(id, true);
  revalidatePath("/", "layout");
  return problem;
}

/** The owner has looked at the warning about the payment. */
export async function attentionDone(id: string) {
  await requireSession();
  if (!isId(id)) return OLD;
  return change(() => clearAttention(id));
}

export async function saveNotes(id: string, tracking: string, notes: string) {
  await requireSession();
  if (!isId(id) || typeof tracking !== "string" || typeof notes !== "string") return OLD;
  if (tracking.trim().length > 100) return "A tracking number can be at most 100 letters.";
  if (notes.length > 5000) return "Notes can be at most 5000 letters.";
  return change(() => saveOrderNotes(id, tracking.trim(), notes.trim()));
}

export async function switchCheckout(open: boolean) {
  await requireSession();
  if (open === true && !(payMode() && process.env.STRIPE_WEBHOOK_SECRET)) return "Checkout cannot be opened yet: Stripe is not set up here, so nobody could pay.";
  return change(() => saveCheckout({ checkout_open: open === true }));
}

export async function switchAccounts(open: boolean) {
  await requireSession();
  return change(() => saveCheckout({ accounts_open: open === true }));
}

export async function switchGoogle(open: boolean) {
  await requireSession();
  return change(() => saveCheckout({ google_open: open === true }));
}

export async function saveRules(values: Record<string, unknown>): Promise<Errors | undefined> {
  await requireSession();
  const parsed = parseSettings(values ?? {});
  if (!parsed.row) return parsed.errors;
  const problem = await change(() => saveCheckout(parsed.row));
  return problem ? { form: problem } : undefined;
}

export async function saveDelivery(id: string | null, values: Record<string, unknown>): Promise<Errors | undefined> {
  await requireSession();
  if (id !== null && !isId(id)) return { form: OLD };
  const parsed = parseMethod(values ?? {});
  if (!parsed.row) return parsed.errors;
  const problem = await change(() => saveMethod(id, parsed.row));
  return problem ? { form: problem } : undefined;
}

export async function deleteDelivery(id: string) {
  await requireSession();
  if (!isId(id)) return OLD;
  return change(() => removeMethod(id));
}
