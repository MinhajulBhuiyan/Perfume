import type { Metadata } from "next";
import { findBulk, getLists } from "@perfume/shared/server";
import { BulkTable } from "@/components/bulk-table";
import { Pages } from "@/components/pages";
import { readFilters, readPage } from "@/lib/bulk-filters";
import { requireSession } from "@/lib/session";
import { readOr } from "@/lib/site-read";

export const maxDuration = 60; // seconds, for a large save
export const metadata: Metadata = { title: "Bulk edit" };

const PER_PAGE = 100;

export default async function BulkPage({ searchParams }: PageProps<"/bulk">) {
  await requireSession();
  const params = await searchParams;
  const filters = readFilters(params);
  const page = readPage(params.page);
  const { data, instead } = await readOr(Promise.all([findBulk(filters, page, PER_PAGE), getLists()]), "0015_bulk.sql");
  const link = (n: number) => `/bulk?${new URLSearchParams({ ...filters, page: String(n) })}`;
  return (
    <>
      <h1 className="text-2xl font-semibold">Bulk edit</h1>
      <p className="mt-2 max-w-3xl text-sm text-ink-soft">Change numbers in the table, or tick rows and give them all the same detail. You see every change before it is saved. An empty stock number means in stock, not counted: it cannot be ordered online. An empty sale price means no sale.</p>
      {instead ?? (
        <BulkTable key={link(page)} rows={data![0].rows} total={data![0].total} filters={filters} lists={data![1]}>
          <Pages page={page} pages={Math.ceil(data![0].total / PER_PAGE)} link={link} />
        </BulkTable>
      )}
    </>
  );
}
