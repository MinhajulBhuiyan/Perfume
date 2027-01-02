import type { Metadata } from "next";
import Link from "next/link";
import { ukTime } from "@perfume/shared/orders";
import { getChanges } from "@perfume/shared/server";
import { Pages } from "@/components/pages";
import { readPage } from "@/lib/bulk-filters";
import { requireSession } from "@/lib/session";
import { readOr } from "@/lib/site-read";

export const metadata: Metadata = { title: "Change history" };

const PER_PAGE = 50;

export default async function ChangesPage({ searchParams }: PageProps<"/changes">) {
  await requireSession();
  const page = readPage((await searchParams).page);
  const { data, instead } = await readOr(getChanges(page, PER_PAGE), "0015_bulk.sql");
  return (
    <>
      <h1 className="text-2xl font-semibold">Change history</h1>
      <p className="mt-2 max-w-3xl text-sm text-ink-soft">Every import and bulk edit, the newest first. Open one to see what it changed, or to undo it. For single stock numbers, see the <Link href="/inventory/history" className="underline">stock history</Link>.</p>
      {instead ?? (
        <>
          <div className="card mt-6 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-ink-soft">
                <tr>{["When", "What", "Changes", "Products", "State"].map((h) => <th key={h} scope="col" className="px-3 py-3 font-medium">{h}</th>)}</tr>
              </thead>
              <tbody>
                {data!.changes.map((c) => (
                  <tr key={c.id} className="border-b border-line last:border-0">
                    <th scope="row" className="px-3 py-2 font-medium whitespace-nowrap"><Link href={`/changes/${c.id}`} className="inline-block py-2 underline">{ukTime(c.at)}</Link></th>
                    <td className="max-w-72 px-3 py-2 break-words">{c.kind === "import" ? `Import: ${c.file || "a file"}` : "Bulk edit"}</td>
                    <td className="px-3 py-2">{c.items}</td>
                    <td className="px-3 py-2">{c.products}</td>
                    <td className="px-3 py-2">{c.undone_at ? "Undone" : "Saved"}</td>
                  </tr>
                ))}
                {!data!.changes.length && <tr><td colSpan={5} className="px-3 py-8 text-center text-ink-soft">No imports or bulk edits yet.</td></tr>}
              </tbody>
            </table>
          </div>
          <Pages page={page} pages={Math.ceil(data!.total / PER_PAGE)} link={(n) => `/changes?page=${n}`} />
        </>
      )}
    </>
  );
}
