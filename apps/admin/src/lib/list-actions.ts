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

type Answer = { id: string } | { errors: Errors } | { hides: number };

/** Add an item (id === null) or change one. sure: the person agreed that products are hidden. stay: give the new id instead of going to the list. */
export async function saveListItem(list: string, id: string | null, values: Record<string, unknown>, { sure = false, stay = false } = {}): Promise<Answer> {
  await requireSession();
  if (!isList(list) || (id !== null && !isId(id)) || !values || typeof values !== "object") return { errors: { form: "This list does not exist." } };
  let saved: Answer;
  try {
    saved = await saveItem(list, id, values, sure === true);
  } catch (error) {
    return { errors: { form: message(error) } };
  }
  if (!("id" in saved)) return saved;
  revalidatePath("/", "layout");
  if (stay === true) return saved;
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
