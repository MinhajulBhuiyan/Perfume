import type { Metadata } from "next";
import Link from "next/link";
import { sizeLabel } from "@perfume/shared";
import { ukTime } from "@perfume/shared/orders";
import { getStockHistory } from "@perfume/shared/server";
import { Pages } from "@/components/pages";
import { readPage } from "@/lib/bulk-filters";
import { requireSession } from "@/lib/session";
import { readOr } from "@/lib/site-read";

export const metadata: Metadata = { title: "Stock history" };

const PER_PAGE = 100;
const WHY = { panel: "Typed in the panel", order: "Order", bulk: "Bulk edit", import: "Import", undo: "Undo" };
const number = (n: number | null) => n ?? "not counted";

export default async function StockHistoryPage({ searchParams }: PageProps<"/inventory/history">) {
  await requireSession();
  const params = await searchParams;
  const size = typeof params.size === "string" && /^\d{1,15}$/.test(params.size) ? params.size : "";
  const page = readPage(params.page);
  const { data, instead } = await readOr(getStockHistory(size, page, PER_PAGE), "0015_bulk.sql");
  return (
    <>
      <p className="text-sm"><Link href="/inventory" className="underline">Inventory</Link></p>
      <h1 className="mt-2 text-2xl font-semibold">Stock history</h1>
      <p className="mt-2 max-w-3xl text-sm text-ink-soft">Every change of a stock number, the newest first. It started when this page was added: earlier changes are not known. {size && <Link href="/inventory/history" className="underline">Show all sizes</Link>}</p>
      {instead ?? (
        <>
          <div className="card mt-6 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-ink-soft">
                <tr>{["When", "Product", "Size", "Before", "After", "Why"].map((h) => <th key={h} scope="col" className="px-3 py-3 font-medium">{h}</th>)}</tr>
              </thead>
              <tbody>
                {data!.lines.map((l) => (
                  <tr key={l.id} className="border-b border-line last:border-0">
                    <td className="px-3 py-2 whitespace-nowrap">{ukTime(l.at)}</td>
                    <th scope="row" className="px-3 py-2 font-medium"><Link href={`/inventory/history?size=${l.size_id}`} className="inline-block py-2 hover:underline">{l.name}</Link></th>
                    <td className="px-3 py-2 whitespace-nowrap">{sizeLabel(l)}</td>
                    <td className="px-3 py-2">{number(l.old)}</td>
                    <td className="px-3 py-2 font-medium">{number(l.new)}</td>
                    <td className="px-3 py-2">{l.ref ? <Link href={l.why === "order" ? `/orders/${l.ref}` : `/changes/${l.ref}`} className="inline-block py-2 underline">{WHY[l.why]}</Link> : WHY[l.why]}</td>
                  </tr>
                ))}
                {!data!.lines.length && <tr><td colSpan={6} className="px-3 py-8 text-center text-ink-soft">No stock number changed yet.</td></tr>}
              </tbody>
            </table>
          </div>
          <Pages page={page} pages={Math.ceil(data!.total / PER_PAGE)} link={(n) => `/inventory/history?${new URLSearchParams({ ...(size ? { size } : {}), page: String(n) })}`} />
        </>
      )}
    </>
  );
}
