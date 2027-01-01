"use server";
// Every action here checks the session itself: they can be called without using the pages.
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminCatalog, createPhotoUpload } from "@perfume/shared/server";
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
  if (/^(A product with|This product is|Invalid product)/.test(text)) return text;
  console.error("Database write failed:", text);
  return "The database could not be reached. Nothing was saved. Try again.";
};

const slugify = (name: string) =>
  name.normalize("NFKD").toLowerCase().replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50);

export type SaveResult = { errors: Errors };

/** Add a product (id === null) or change one. */
export async function saveProduct(id: string | null, values: Record<string, unknown>): Promise<SaveResult> {
  await requireSession();
  try {
    const old = id ? (await adminCatalog.find({ ids: [id], perPage: 1 })).products[0] : undefined;
    if (id && !old) return { errors: { form: "This product is no longer in the database." } };

    let slug = old?.slug ?? "";
    if (!old) {
      const base = slugify(String(values.name ?? "")) || `perfume-${randomUUID().slice(0, 6)}`;
      const taken = async (s: string) => s === "new" || (await adminCatalog.find({ slugs: [s], perPage: 1 })).total > 0;
      slug = base;
      for (let n = 2; await taken(slug); n++) slug = `${base}-${n}`;
    }

    const parsed = parseProduct({
      ...values,
      id: old?.id ?? slug,
      slug,
      addedOrder: old?.addedOrder ?? ((await adminCatalog.find({ sort: "newest", perPage: 1 })).products[0]?.addedOrder ?? 0) + 1,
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

const photoTypes = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" } as const;

/** Where the browser may upload one photo. The file goes straight to storage, not through this server. */
export async function startPhotoUpload(type: string) {
  await requireSession();
  const extension = photoTypes[type as keyof typeof photoTypes];
  if (!extension) return { error: "Choose a JPG, PNG or WebP photo." };
  try {
    return await createPhotoUpload(extension);
  } catch (error) {
    console.error("Photo upload failed:", error instanceof Error ? error.message : "");
    return { error: "The photo could not be uploaded. Try again." };
  }
}
