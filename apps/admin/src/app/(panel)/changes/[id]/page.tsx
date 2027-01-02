import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ukTime } from "@perfume/shared/orders";
import { getChange } from "@perfume/shared/server";
import { Lines } from "@/components/change-preview";
import { Pages } from "@/components/pages";
import { UndoButton } from "@/components/undo-button";
import { readPage } from "@/lib/bulk-filters";
import { requireSession } from "@/lib/session";
import { readOr } from "@/lib/site-read";

export const maxDuration = 60; // seconds, for a large save
export const metadata: Metadata = { title: "One change" };

const PER_PAGE = 100;

export default async function ChangePage({ params, searchParams }: PageProps<"/changes/[id]">) {
  await requireSession();
  const { id } = await params;
  const { page: asked, left } = await searchParams;
  if (!/^\d{1,15}$/.test(id)) notFound();
  const page = readPage(asked);
  const { data, instead } = await readOr(getChange(id, page, PER_PAGE, left === "1"), "0015_bulk.sql");
  if (!instead && !data) notFound();
  const change = data?.change;
  return (
    <>
      <p className="text-sm"><Link href="/changes" className="underline">Change history</Link></p>
      <h1 className="mt-2 text-2xl font-semibold break-words">{change ? (change.kind === "import" ? `Import: ${change.file || "a file"}` : "Bulk edit") : "One change"}</h1>
      {instead ?? (
        <>
          <p className="mt-2 text-sm text-ink-soft">{ukTime(change!.at)} · {change!.items} {change!.items === 1 ? "change" : "changes"} in {change!.products} {change!.products === 1 ? "product" : "products"}</p>
          <div className="mt-4">
            {change!.undone_at ? (
              <div role="status" className="rounded-lg bg-blush px-4 py-3 text-sm">
                <p>Undone on {ukTime(change!.undone_at)}. {change!.items - data!.left} of {change!.items} were put back.</p>
                {data!.left > 0 && <p className="mt-1">{data!.left} {data!.left === 1 ? "was" : "were"} left alone, because {data!.left === 1 ? "it" : "they"} changed after this, or the old value no longer fits. {left === "1" ? <Link href={`/changes/${id}`} className="underline">Show everything</Link> : <Link href={`/changes/${id}?left=1`} className="underline">Show only these</Link>}</p>}
              </div>
            ) : <UndoButton id={id} items={change!.items} />}
          </div>
          <div className="card mt-6">
            <Lines lines={data!.lines} heads={["Before", "After"]} marks={change!.undone_at ? data!.lines.map((l) => (l.undone ? "Put back" : "Left alone")) : undefined} />
          </div>
          <Pages page={page} pages={Math.ceil(data!.total / PER_PAGE)} link={(n) => `/changes/${id}?${left === "1" ? "left=1&" : ""}page=${n}`} />
        </>
      )}
    </>
  );
}
