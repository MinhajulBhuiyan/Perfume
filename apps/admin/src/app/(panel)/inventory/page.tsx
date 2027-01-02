import type { Metadata } from "next";
import Link from "next/link";
import { adminCatalog, findStock } from "@perfume/shared/server";
import { requireSession } from "@/lib/session";
import { StockTable } from "@/components/stock-table";

export const metadata: Metadata = { title: "Inventory" };

const PER_PAGE = 50;

export default async function InventoryPage({ searchParams }: PageProps<"/inventory">) {
  await requireSession();
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
  const filters = { q: one(params.q), brand: one(params.brand), level: one(params.level), page: Math.min(10000, Math.max(1, Math.floor(Number(one(params.page)) || 1))) };
  const found = await Promise.all([findStock({ ...filters, perPage: PER_PAGE }), adminCatalog.lists()]).catch((e) => {
    console.error("Database read failed:", e instanceof Error ? e.message : "");
  });

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Inventory</h1>
        <Link href="/inventory/history" className="btn-line">Stock history</Link>
      </div>
      <p className="mt-2 text-sm text-ink-soft">Empty means in stock, not counted: it cannot be ordered online. 0 means out of stock. For a pack, count packs, not bottles.</p>
      {found ? (
        <StockTable rows={found[0].rows} total={found[0].total} pages={Math.max(1, Math.ceil(found[0].total / PER_PAGE))} filters={filters} brands={found[1].brands} />
      ) : (
        <p role="alert" className="card mt-6 p-6 text-danger">The database could not be reached. Reload to try again.</p>
      )}
    </>
  );
}
