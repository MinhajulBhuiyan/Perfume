"use client";

import Image from "next/image";
import Link from "next/link";
import Form from "next/form";
import { inStock, money, sizeLabel, type Product } from "@perfume/shared";
import { deleteProduct, setVisible } from "@/lib/actions";

type Filters = { q: string; brand: string; family: string; page: number };
type Props = { products: Product[]; total: number; pages: number; filters: Filters; brands: string[]; families: string[]; inactive: string[]; low: Record<string, string[]> };

export function ProductTable({ products: shown, total, pages, filters, brands, families, inactive, low: lowSizes }: Props) {
  const link = (page: number) => `/?${new URLSearchParams({ q: filters.q, brand: filters.brand, family: filters.family, page: String(page) })}`;
  const submit = (e: React.ChangeEvent<HTMLSelectElement>) => e.currentTarget.form?.requestSubmit();

  return (
    <>
      <Form action="/" key={`${filters.q}|${filters.brand}|${filters.family}`} className="mt-6 flex flex-wrap gap-3">
        <input name="q" defaultValue={filters.q} placeholder="Search name or note" aria-label="Search products" className="field max-w-xs" />
        <select name="brand" defaultValue={filters.brand} onChange={submit} aria-label="Brand" className="field w-auto">
          <option value="">All brands</option>
          {brands.map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
        <select name="family" defaultValue={filters.family} onChange={submit} aria-label="Family" className="field w-auto">
          <option value="">All families</option>
          {families.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
        <button type="submit" className="btn-line">
          Search
        </button>
        <p className="self-center text-sm text-ink-soft" aria-live="polite">
          {total} products
        </p>
      </Form>

      <div className="card mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line text-ink-soft">
            <tr>
              {["Photo", "Name", "Brand", "Prices", "Stock", "Status", "Actions"].map((h) => (
                <th key={h} scope="col" className="px-3 py-3 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((p) => {
              const counted = p.sizes.every((s) => s.stock !== null);
              const total = counted ? p.sizes.reduce((n, s) => n + (s.stock ?? 0), 0) : p.sizes.some(inStock) ? "In stock" : "Out of stock";
              const low = lowSizes[p.id] ?? [];
              return (
                <tr key={p.id} className="border-b border-line last:border-0">
                  <td className="px-3 py-2">
                    <Image src={p.image} alt="" width={44} height={56} unoptimized className="h-14 w-11 rounded-lg bg-blush object-cover" />
                  </td>
                  <th scope="row" className="px-3 py-2 font-medium">
                    {p.name}
                  </th>
                  <td className="px-3 py-2">{p.brand}</td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {p.sizes.map((s) => (
                      <div key={sizeLabel(s)}>
                        {sizeLabel(s)} · {money(s.price)}
                      </div>
                    ))}
                  </td>
                  <td className="px-3 py-2">
                    <span className="font-medium">{total}</span>
                    {low.length > 0 && (
                      <div className="mt-1 max-w-36 rounded-lg bg-danger px-2 py-0.5 text-xs text-white">
                        Low: {low.join(", ")}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2">{p.visible && inactive.includes(p.brand) ? <span className="text-ink-soft">Hidden: its brand is inactive</span> : p.visible ? "Visible" : <span className="text-ink-soft">Hidden</span>}</td>
                  <td className="px-3 py-2">
                    <div className="flex flex-col gap-2 xl:flex-row">
                      <Link href={`/products/${p.id}`} className="btn-line w-full xl:w-auto">
                        Edit
                      </Link>
                      <form action={setVisible.bind(null, p.id, !p.visible)}>
                        <button type="submit" className="btn-line w-full xl:w-auto">
                          {p.visible ? "Hide" : "Show"}
                        </button>
                      </form>
                      <form
                        action={deleteProduct.bind(null, p.id)}
                        onSubmit={(e) => {
                          if (!window.confirm(`Delete ${p.name}? This removes it from the database and cannot be undone here.`)) e.preventDefault();
                        }}
                      >
                        <button type="submit" className="btn-line w-full xl:w-auto">
                          Delete
                        </button>
                      </form>
                    </div>
                  </td>
                </tr>
              );
            })}
            {!shown.length && (
              <tr>
                <td colSpan={7} className="px-3 py-8 text-center text-ink-soft">
                  No products match.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-4 flex items-center gap-3 text-sm">
          {filters.page > 1 && <Link href={link(Math.min(filters.page - 1, pages))} className="btn-line">Previous</Link>}
          Page {Math.min(filters.page, pages)} of {pages}
          {filters.page < pages && <Link href={link(filters.page + 1)} className="btn-line">Next</Link>}
        </nav>
      )}
    </>
  );
}
