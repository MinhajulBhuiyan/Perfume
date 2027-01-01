import type { Metadata } from "next";
import Link from "next/link";
import { adminCatalog, type CatalogList } from "@perfume/shared/server";
import { requireSession } from "@/lib/session";
import { storeUrl } from "@/lib/photos";
import { ProductTable } from "@/components/product-table";

export const metadata: Metadata = { title: "Products" };

export default async function ProductsPage({ searchParams }: PageProps<"/">) {
  await requireSession();
  const { saved, error } = await searchParams;
  let list: CatalogList | undefined;
  try {
    list = await adminCatalog.list();
  } catch (e) {
    console.error("Google Sheet read failed:", e instanceof Error ? e.message : "");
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
          <p className="font-medium">Some rows in the Sheet are not valid, so they are not shown:</p>
          <ul className="mt-1 list-disc pl-5">
            {list.problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {list ? (
        <ProductTable products={list.products} storeUrl={await storeUrl()} />
      ) : (
        <p role="alert" className="card mt-6 p-6 text-danger">The Google Sheet could not be reached. Reload to try again.</p>
      )}
    </>
  );
}
