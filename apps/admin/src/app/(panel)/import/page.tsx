import type { Metadata } from "next";
import Link from "next/link";
import { BULK } from "@perfume/shared/bulk";
import { getLists } from "@perfume/shared/server";
import { BulkSelects } from "@/components/bulk-filters";
import { ImportForm } from "@/components/import-form";
import { requireSession } from "@/lib/session";
import { readOr } from "@/lib/site-read";

export const maxDuration = 60; // seconds, for a large save
export const metadata: Metadata = { title: "Import and export" };

const CHOICES = ["type_id", "gender", "main_family_id", "origin_country_id", "concentration_id", "longevity_id", "seasons", "occasions"] as const;

export default async function ImportPage({ searchParams }: PageProps<"/import">) {
  await requireSession();
  const { error } = await searchParams;
  const { data: lists, instead } = await readOr(getLists(), "0015_bulk.sql");
  return (
    <>
      <h1 className="text-2xl font-semibold">Import and export</h1>
      <p className="mt-2 max-w-3xl text-sm text-ink-soft">Download your products, fill them in with Excel or Google Sheets, and upload the file again. Every import is in the <Link href="/changes" className="underline">change history</Link>, where you can undo it.</p>
      {error && <p role="alert" className="mt-4 rounded-lg border border-danger px-4 py-3 text-sm text-danger">The file could not be made. Try again.</p>}
      {instead ?? (
        <>
          <section aria-labelledby="download" className="card mt-6 p-5">
            <h2 id="download" className="font-semibold">1. Download</h2>
            <form action="/import/file" className="mt-3 flex flex-wrap gap-3">
              <BulkSelects filters={{ q: "", brand: "", type: "", missing: "" }} lists={lists!} />
              <button type="submit" className="btn">Download CSV</button>
            </form>
            <p className="mt-3 text-sm text-ink-soft">One row for each size. There is no cost price or supplier in the file.</p>
          </section>

          <section aria-labelledby="fill" className="card mt-4 p-5">
            <h2 id="fill" className="font-semibold">2. Fill it in</h2>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
              <li>Keep the first row, the Product ID and the Size ID. They tell us which row is which.</li>
              <li>Write stock and prices under “New stock”, “New price” and “New sale price”. To end a sale, write none as the new sale price. “Stock now”, “Price now” and “Sale price now” are only to read, and so are the name, brand and size.</li>
              <li>An empty cell changes nothing. To empty a detail, use the product form.</li>
              <li>A product with more sizes has more rows. Filling in its details in one of them is enough.</li>
              <li>Put a comma between notes, seasons or occasions: Rose, Oud, Amber.</li>
              <li>Save it as “CSV UTF-8” in Excel, or choose File, Download, CSV in Google Sheets.</li>
            </ul>
            <details className="mt-4 text-sm">
              <summary className="cursor-pointer font-medium">Words that you can use</summary>
              <dl className="mt-3 space-y-3">
                {CHOICES.map((f) => (
                  <div key={f}>
                    <dt className="font-medium">{BULK[f].label}</dt>
                    <dd className="text-ink-soft">{lists![f].map((x) => x.name).join(", ") || "None yet"}</dd>
                  </div>
                ))}
                <div>
                  <dt className="font-medium">Notes</dt>
                  <dd className="text-ink-soft">All names in your <Link href="/lists/notes" className="underline">list of notes</Link>. A new note or country goes into its list first.</dd>
                </div>
              </dl>
            </details>
          </section>

          <section aria-labelledby="upload" className="card mt-4 p-5">
            <h2 id="upload" className="font-semibold">3. Upload and check</h2>
            <p className="mt-1 text-sm text-ink-soft">You see what would change first. Nothing is saved until you press Save.</p>
            <ImportForm />
          </section>
        </>
      )}
    </>
  );
}
