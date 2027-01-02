"use server";
// Every action here checks the session itself: they can be called without using the pages.
import { revalidatePath } from "next/cache";
import { checkBulk, ListError, saveBulk, undoChange, type Asked, type Preview } from "@perfume/shared/server";
import { isBulkField, MAX_CSV, type Edit } from "@perfume/shared/bulk";
import { requireSession } from "./session";

/** What the browser sends. The server looks at it again before it saves, so the preview is never believed. */
export type Sent = { kind: "import"; file: File } | Exclude<Asked, { kind: "import" }>;
type Problem = { problem: string };

const OLD = "This page is out of date. Reload it.";
const isId = (v: unknown): v is string => typeof v === "string" && /^\d{1,15}$/.test(v);
const isText = (v: unknown): v is string => typeof v === "string" && v.length <= 5000;
const isEdit = (e: Edit) => !!e && isText(e.product) && (e.size === null || isId(e.size)) && !!e.values && typeof e.values === "object" && Object.entries(e.values).every(([f, v]) => isBulkField(f) && isText(v));

async function read(sent: Sent): Promise<Asked | Problem> {
  if (sent?.kind === "import") {
    if (!(sent.file instanceof Blob) || !sent.file.size) return { problem: "Choose a CSV file first." };
    if (sent.file.size > MAX_CSV) return { problem: "This file is larger than 4 MB. Split it into smaller files." };
    return { kind: "import", file: String(sent.file.name ?? "").slice(0, 200), bytes: new Uint8Array(await sent.file.arrayBuffer()) };
  }
  if (sent?.kind === "bulk" && Array.isArray(sent.edits) && sent.edits.length <= 1000 && sent.edits.every(isEdit)) return { kind: "bulk", edits: sent.edits.map((e) => ({ row: 0, product: e.product, size: e.size, values: e.values })) };
  if (sent?.kind === "set" && isBulkField(sent.field) && isText(sent.value)) {
    if (sent.filters && Object.values(sent.filters).every((v) => v === undefined || isText(v))) return { kind: "set", field: sent.field, value: sent.value, filters: sent.filters };
    if (Array.isArray(sent.sizes) && sent.sizes.length <= 1000 && sent.sizes.every(isId)) return { kind: "set", field: sent.field, value: sent.value, sizes: sent.sizes };
  }
  return { problem: OLD };
}

const NO_READ = "The database could not be reached. Nothing was saved. Try again.";
const NO_ANSWER = "The database did not answer. Look in the change history to see if this was done, before you try again.";

async function answer<T>(what: () => Promise<T>, otherwise = NO_READ): Promise<T | Problem> {
  try {
    return await what();
  } catch (error) {
    if (error instanceof ListError) return { problem: error.message };
    console.error("Bulk change failed:", error instanceof Error ? error.message : "");
    return { problem: otherwise };
  }
}

export async function checkChanges(sent: Sent, page: number): Promise<Preview | Problem> {
  await requireSession();
  const asked = await read(sent);
  return "problem" in asked ? asked : answer(() => checkBulk(asked, Number.isInteger(page) ? page : 1));
}

export async function saveChanges(sent: Sent, mark: string, agreed: boolean): Promise<{ id: number } | Problem> {
  await requireSession();
  const asked = await read(sent);
  if ("problem" in asked) return asked;
  const saved = await answer(() => saveBulk(asked, String(mark), agreed === true), NO_ANSWER);
  revalidatePath("/", "layout");
  return saved;
}

export async function undo(id: string): Promise<{ back: number; left: number } | Problem> {
  await requireSession();
  if (!isId(id)) return { problem: OLD };
  const done = await answer(() => undoChange(id), NO_ANSWER);
  revalidatePath("/", "layout");
  return done;
}
