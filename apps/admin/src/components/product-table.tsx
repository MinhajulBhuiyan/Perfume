"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { families, money, searchProducts, type Product } from "@perfume/shared";
import { deleteProduct, setVisible } from "@/lib/actions";

const LOW = 5;

export function ProductTable({ products, storeUrl }: { products: Product[]; storeUrl: string }) {
  const [query, setQuery] = useState("");
  const [family, setFamily] = useState("");
  const shown = searchProducts(products, query).filter((p) => !family || p.family === family);

  return (
    <>
      <div className="mt-6 flex flex-wrap gap-3">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name or note" aria-label="Search products" className="field max-w-xs" />
        <select value={family} onChange={(e) => setFamily(e.target.value)} aria-label="Family" className="field w-auto">
          <option value="">All families</option>
          {families.map((f) => (
            <option key={f.name}>{f.name}</option>
          ))}
        </select>
        <p className="self-center text-sm text-ink-soft" aria-live="polite">
          {shown.length} of {products.length}
        </p>
      </div>

      <div className="card mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line text-ink-soft">
            <tr>
              {["Photo", "Name", "Family", "Prices", "Total stock", "Status", "Actions"].map((h) => (
                <th key={h} scope="col" className="px-3 py-3 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((p) => {
              const total = p.sizes.reduce((n, s) => n + s.stock, 0);
              const low = p.sizes.filter((s) => s.stock < LOW);
              return (
                <tr key={p.id} className="border-b border-line last:border-0">
                  <td className="px-3 py-2">
                    <Image src={p.image.startsWith("/") ? storeUrl + p.image : p.image} alt="" width={44} height={56} unoptimized className="h-14 w-11 rounded-lg bg-blush object-cover" />
                  </td>
                  <th scope="row" className="px-3 py-2 font-medium">
                    {p.name}
                  </th>
                  <td className="px-3 py-2">{p.family}</td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {p.sizes.map((s) => (
                      <div key={s.ml}>
                        {s.ml} ml · {money(s.price)}
                      </div>
                    ))}
                  </td>
                  <td className="px-3 py-2">
                    <span className="font-medium">{total}</span>
                    {low.length > 0 && (
                      <div className="mt-1 max-w-36 rounded-lg bg-danger px-2 py-0.5 text-xs text-white">
                        Low: {low.map((s) => `${s.ml} ml (${s.stock})`).join(", ")}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2">{p.visible ? "Visible" : <span className="text-ink-soft">Hidden</span>}</td>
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
                          if (!window.confirm(`Delete ${p.name}? This removes it from the Sheet and cannot be undone here.`)) e.preventDefault();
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
    </>
  );
}
