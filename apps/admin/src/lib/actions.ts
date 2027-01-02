"use server";
// Every action here checks the session itself: they can be called without using the pages.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminCatalog, ListError, saveProductForm, setStock, storePicture } from "@perfume/shared/server";
import { isPictureKind, MAX_SENT } from "@perfume/shared/picture";
import { parseStock, type Errors, type ProductChanges } from "@perfume/shared/product-fields";
import { endSession, loginReady, passwordMatches, requireSession, startSession } from "./session";

const attempts = { failed: 0, until: 0 };

export async function login(_: string, form: FormData): Promise<string> {
  if (!loginReady()) return "Login is turned off. Set ADMIN_PASSWORD in apps/admin/.env.local and restart the panel.";
  if (Date.now() < attempts.until) return "Too many wrong passwords. Wait a minute and try again.";
  if (!passwordMatches(String(form.get("password") ?? ""))) {
    if (++attempts.failed >= 5) Object.assign(attempts, { failed: 0, until: Date.now() + 60_000 });
    return "That password is not right.";
  }
  attempts.failed = 0;
  await startSession();
  redirect("/");
}

export async function logout() {
  await endSession();
  redirect("/login");
}

const message = (error: unknown) => {
  const text = error instanceof Error ? error.message : "";
  // Only our own messages are shown; anything else stays in the server log.
  if (error instanceof ListError || text.startsWith("This product is")) return text;
  console.error("Database write failed:", text);
  return "The database could not be reached. Nothing was saved. Try again.";
};

const isStrings = (v: unknown) => Array.isArray(v) && v.every((x) => typeof x === "string");
const isValues = (v: unknown) => !!v && typeof v === "object" && Object.values(v).every((x) => typeof x === "string" || typeof x === "boolean" || isStrings(x));
const isSizes = (v: unknown) =>
  Array.isArray(v) && v.length <= 50 && v.every((s) => s && typeof s === "object" && (s.id === null || /^\d{1,15}$/.test(s.id)) && isValues(s.values));

/** Add a product (id === null) or change one. Only what was changed is sent, so nothing else can be overwritten. */
export async function saveProduct(id: string | null, changes: ProductChanges): Promise<Errors> {
  await requireSession();
  if (!(id === null || typeof id === "string") || !isValues(changes?.values) || !isSizes(changes.sizes) || !isStrings(changes.removed)) return { form: "This form is out of date. Reload the page." };
  try {
    const errors = await saveProductForm(id, changes);
    if (errors) return errors;
  } catch (error) {
    return { form: message(error) };
  }
  revalidatePath("/", "layout");
  redirect("/?saved=1");
}

/** Change one stock number. "seen" is the number the person saw. Gives a message when it was not saved. */
export async function saveStock(id: string, seen: number | null, typed: string): Promise<string | undefined> {
  await requireSession();
  if (typeof id !== "string" || !/^\d{1,15}$/.test(id) || !(seen === null || Number.isInteger(seen)) || typeof typed !== "string") return "This page is out of date. Reload it.";
  let problem: string | undefined;
  try {
    await setStock(id, seen, parseStock(typed));
  } catch (error) {
    problem = typeof error === "string" ? error : message(error);
  }
  revalidatePath("/", "layout");
  return problem;
}

export async function setVisible(id: string, visible: boolean) {
  await requireSession();
  let problem = "";
  try {
    await adminCatalog.setVisible(id, visible === true);
  } catch (error) {
    problem = message(error);
  }
  revalidatePath("/");
  if (problem) redirect(`/?error=${encodeURIComponent(problem)}`);
}

export async function deleteProduct(id: string) {
  await requireSession();
  let problem = "";
  try {
    await adminCatalog.remove(id);
  } catch (error) {
    problem = message(error);
  }
  revalidatePath("/");
  if (problem) redirect(`/?error=${encodeURIComponent(problem)}`);
}

/** Keeps one uploaded picture. The browser already made it smaller; what it really is, is checked again here. */
export async function savePicture(form: FormData): Promise<{ link: string } | { error: string }> {
  await requireSession();
  const file = form.get("file");
  const kind = form.get("kind");
  if (!(file instanceof Blob) || !isPictureKind(kind)) return { error: "Choose a JPG, PNG or WebP photo." };
  if (file.size > MAX_SENT) return { error: "This picture is too large." };
  try {
    return await storePicture(new Uint8Array(await file.arrayBuffer()), kind);
  } catch (error) {
    console.error("Photo upload failed:", error instanceof Error ? error.message : "");
    return { error: "The photo could not be uploaded. Try again." };
  }
}
