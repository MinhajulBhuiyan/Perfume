import type { Metadata } from "next";
import { notesToMerge } from "@perfume/shared/server";
import { requireSession } from "@/lib/session";
import { MergeForm } from "@/components/merge-form";

export const metadata: Metadata = { title: "Merge two notes" };

export default async function MergePage({ searchParams }: PageProps<"/lists/notes/merge">) {
  await requireSession();
  const { wrong } = await searchParams;
  const notes = await notesToMerge();
  return (
    <>
      <h1 className="text-2xl font-semibold">Merge two notes</h1>
      <p className="mt-2 text-sm text-ink-soft">Use this when the same note is in the list twice. Products with the wrong note get the correct one.</p>
      <MergeForm notes={notes} start={notes.find((n) => n.id === wrong)?.id ?? ""} />
    </>
  );
}
