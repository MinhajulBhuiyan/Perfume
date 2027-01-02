"use server";
// Every action here checks the session itself: they can be called without using the pages.
import { revalidatePath } from "next/cache";
import { ListError, removeMethod, saveCheckout, saveMethod, saveOrderNotes, setOrderStatus } from "@perfume/shared/server";
import { isStatus, parseMethod, parseSettings } from "@perfume/shared/orders";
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
  return change(() => setOrderStatus(id, seen, status, restock === true));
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
