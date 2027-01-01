"use server";
// Every action here checks the session itself: they can be called without using the pages.
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminCatalog } from "@perfume/shared/server";
import { parseProduct, type Errors } from "@perfume/shared/validate";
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
  if (/^(A product with|This product is|Invalid product|The Sheet is missing)/.test(text)) return text;
  console.error("Google Sheet write failed:", text);
  return "The Google Sheet could not be reached. Nothing was saved. Try again.";
};

const slugify = (name: string) =>
  name.normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50);

export type SaveResult = { errors: Errors };

/** Add a product (id === null) or change one. */
export async function saveProduct(id: string | null, values: Record<string, unknown>): Promise<SaveResult> {
  await requireSession();
  try {
    const { products } = await adminCatalog.list();
    const old = id ? products.find((p) => p.id === id) : undefined;
    if (id && !old) return { errors: { form: "This product is no longer in the Sheet." } };

    let slug = old?.slug ?? "";
    if (!old) {
      const base = slugify(String(values.name ?? "")) || `perfume-${randomUUID().slice(0, 6)}`;
      const taken = new Set(["new", ...products.flatMap((p) => [p.id, p.slug])]);
      slug = base;
      for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
    }

    const parsed = parseProduct({
      ...values,
      id: old?.id ?? slug,
      slug,
      addedOrder: old?.addedOrder ?? Math.max(0, ...products.map((p) => p.addedOrder)) + 1,
    });
    if (!parsed.ok) return { errors: parsed.errors };
    await (old ? adminCatalog.update(parsed.product) : adminCatalog.create(parsed.product));
  } catch (error) {
    return { errors: { form: message(error) } };
  }
  revalidatePath("/");
  redirect("/?saved=1");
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
