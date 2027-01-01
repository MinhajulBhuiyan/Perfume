import type { Metadata } from "next";
import Link from "next/link";
import { adminCatalog, lowSizes, type Found, type Lists } from "@perfume/shared/server";
import { requireSession } from "@/lib/session";
import { ProductTable } from "@/components/product-table";

export const metadata: Metadata = { title: "Products" };

const PER_PAGE = 50;

export default async function ProductsPage({ searchParams }: PageProps<"/">) {
  await requireSession();
  const { saved, error, q, brand, family, page } = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
  const filters = { q: one(q), brand: one(brand), family: one(family), page: Math.max(1, Math.floor(Number(one(page)) || 1)) };
  let list: Found | undefined;
  let lists: Lists | undefined;
  let low: Record<string, string[]> = {};
  try {
    [list, lists] = await Promise.all([
      adminCatalog.find({ q: filters.q, brand: filters.brand, families: filters.family ? [filters.family] : [], page: filters.page, perPage: PER_PAGE }),
      adminCatalog.lists(),
    ]);
    low = await lowSizes(list.products.map((p) => p.id));
  } catch (e) {
    console.error("Database read failed:", e instanceof Error ? e.message : "");
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Products</h1>
        <Link href="/products/new" className="btn">
          Add product
        </Link>
      </div>
      {saved && <p role="status" className="mt-4 rounded-lg bg-blush px-4 py-3 text-sm">Saved. The store shows it within 30 seconds.</p>}
      {typeof error === "string" && <p role="alert" className="mt-4 text-sm text-danger">{error}</p>}
      {list?.problems.length ? (
        <div role="alert" className="card mt-4 p-4 text-sm text-danger">
          <p className="font-medium">Some products in the database are not valid, so they are not shown:</p>
          <ul className="mt-1 list-disc pl-5">
            {list.problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {list && lists ? (
        <ProductTable products={list.products} total={list.total} pages={Math.max(1, Math.ceil(list.total / PER_PAGE))} filters={filters} brands={lists.brands} families={lists.families} low={low} />
      ) : (
        <p role="alert" className="card mt-6 p-6 text-danger">The database could not be reached. Reload to try again.</p>
      )}
    </>
  );
}
