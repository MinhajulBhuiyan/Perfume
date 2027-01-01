"use server";
// Every action here checks the session itself: they can be called without using the pages.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ListError, mergeNotes, removeItem, saveItem } from "@perfume/shared/server";
import { isList, type Errors } from "@perfume/shared/lists";
import { requireSession } from "./session";

const isId = (v: unknown): v is string => typeof v === "string" && /^\d{1,15}$/.test(v);

const message = (error: unknown) => {
  if (error instanceof ListError) return error.message;
  console.error("Database write failed:", error instanceof Error ? error.message : "");
  return "The database could not be reached. Nothing was saved. Try again.";
};

/** Add an item (id === null) or change one. */
export async function saveListItem(list: string, id: string | null, values: Record<string, unknown>): Promise<Errors> {
  await requireSession();
  if (!isList(list) || (id !== null && !isId(id)) || !values || typeof values !== "object") return { form: "This list does not exist." };
  try {
    const errors = await saveItem(list, id, values);
    if (errors) return errors;
  } catch (error) {
    return { form: message(error) };
  }
  revalidatePath("/", "layout");
  redirect(`/lists/${list}?saved=1`);
}

/** Gives a message when it was not deleted. */
export async function deleteListItem(list: string, id: string): Promise<string | undefined> {
  await requireSession();
  if (!isList(list) || !isId(id)) return "This item is no longer in the list.";
  try {
    await removeItem(list, id);
  } catch (error) {
    return message(error);
  }
  revalidatePath("/", "layout");
}

/** Gives a message when the notes were not merged. */
export async function mergeTwoNotes(wrong: string, correct: string): Promise<string> {
  await requireSession();
  if (!isId(wrong) || !isId(correct)) return "Choose two notes.";
  let changed: number;
  try {
    changed = await mergeNotes(wrong, correct);
  } catch (error) {
    return message(error);
  }
  revalidatePath("/", "layout");
  redirect(`/lists/notes?merged=${changed}`);
}
