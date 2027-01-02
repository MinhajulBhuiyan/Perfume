"use server";
// Every action here checks the session itself: they can be called without using the pages.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { findPicks, ListError, removeBanner, saveBanner, saveBusiness, saveBusinessForm, saveHome, savePage, savePopup, saveTop, switchBanner, type Picked } from "@perfume/shared/server";
import { isPage, readPicks, type Errors, type TabPicks } from "@perfume/shared/site";
import { requireSession } from "./session";

const OLD = { form: "This page is out of date. Reload it." };
const isId = (v: unknown): v is string => typeof v === "string" && /^\d{1,15}$/.test(v);
type Typed = Record<string, unknown>;
const typed = (v: unknown): Typed => (v && typeof v === "object" ? (v as Typed) : {});

/** Runs a change and shows the newest data. Gives the errors when it was not saved. */
async function change(what: () => Promise<Errors | undefined | void>): Promise<Errors | undefined> {
  let errors: Errors | undefined;
  try {
    errors = (await what()) ?? undefined;
  } catch (error) {
    if (!(error instanceof ListError)) console.error("Database write failed:", error instanceof Error ? error.message : "");
    errors = { form: error instanceof ListError ? error.message : "The database could not be reached. Nothing was saved. Try again." };
  }
  if (!errors) revalidatePath("/", "layout");
  return errors;
}

export async function saveWebsite(values: Typed) {
  await requireSession();
  return change(() => saveBusiness(typed(values)));
}

/** The offer bar and the trust strip. */
export async function saveTopPage(values: Typed) {
  await requireSession();
  return change(() => saveTop(typed(values)));
}

export async function savePopupPage(values: Typed) {
  await requireSession();
  return change(() => savePopup(typed(values)));
}

/** The page "Business and invoices". */
export async function saveBusinessPage(values: Typed) {
  await requireSession();
  return change(() => saveBusinessForm(typed(values)));
}

export async function saveHomePage(values: Typed, tabs?: TabPicks) {
  await requireSession();
  if (!tabs) return OLD; // a page from before the tabs
  return change(() => saveHome(typed(values), readPicks(tabs)));
}

/** Products to choose from. Undefined when the database could not be reached. */
export async function searchPicks(q: string): Promise<Picked[] | undefined> {
  await requireSession();
  if (typeof q !== "string") return [];
  return findPicks(q).catch((error) => {
    console.error("Database read failed:", error instanceof Error ? error.message : "");
    return undefined;
  });
}

export async function saveInfoPage(slug: string, values: Typed) {
  await requireSession();
  if (!isPage(slug)) return OLD;
  const errors = await change(() => savePage(slug, typed(values)));
  if (errors) return errors;
  redirect(`/pages?saved=${slug}`);
}

export async function saveBannerForm(id: string | null, values: Typed) {
  await requireSession();
  if (id !== null && !isId(id)) return OLD;
  const errors = await change(() => saveBanner(id, typed(values)));
  if (errors) return errors;
  redirect("/banners?saved=1");
}

/** Gives a message when it was not done. */
export async function turnBanner(id: string, on: boolean): Promise<string | undefined> {
  await requireSession();
  return (isId(id) ? await change(() => switchBanner(id, on === true)) : OLD)?.form;
}

export async function deleteBanner(id: string): Promise<string | undefined> {
  await requireSession();
  return (isId(id) ? await change(() => removeBanner(id)) : OLD)?.form;
}
