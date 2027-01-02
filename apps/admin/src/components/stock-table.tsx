"use client";

import { useState, useTransition } from "react";
import Form from "next/form";
import Image from "next/image";
import Link from "next/link";
import { sizeLabel } from "@perfume/shared";
import { parseStock, type StockRow } from "@perfume/shared/product-fields";
import { saveStock } from "@/lib/actions";

type Filters = { q: string; brand: string; level: string; page: number };
type Message = { text: string; bad: boolean };

const shown = (stock: number | null) => (stock === null ? "" : String(stock));

/** One size. The number is saved from its own row. */
function Row({ row, tell }: { row: StockRow; tell: (message: Message) => void }) {
  const [typed, setTyped] = useState<string>(); // undefined: not touched
  const [problem, setProblem] = useState("");
  const [busy, startSaving] = useTransition();
  const label = `${row.name}, ${sizeLabel(row)}`;
  const value = typed ?? shown(row.stock);
  const changed = value.trim() !== shown(row.stock);

  const save = () => {
    try {
      parseStock(value);
    } catch (message) {
      return setProblem(String(message));
    }
    setProblem("");
    startSaving(async () => {
      const wrong = await saveStock(row.id, row.stock, value);
      if (wrong) return tell({ text: `${label}: ${wrong}`, bad: true });
      setTyped(undefined);
      tell({ text: `${label}: ${value.trim() ? `stock is now ${Number(value)}` : "in stock, not counted"}.`, bad: false });
    });
  };

  return (
    <tr className="border-b border-line last:border-0">
      <td className="px-3 py-2">
        <Image src={row.image} alt="" width={44} height={56} unoptimized className="h-14 w-11 rounded-lg bg-blush object-cover" />
      </td>
      <th scope="row" className="px-3 py-2 font-medium">
        <Link href={`/products/${row.productId}`} className="hover:underline">
          {row.name}
        </Link>
        {!row.visible && <span className="block font-normal text-ink-soft">Hidden</span>}
      </th>
      <td className="px-3 py-2">{row.brand}</td>
      <td className="px-3 py-2 whitespace-nowrap">{sizeLabel(row)}</td>
      <td className="px-3 py-2">{row.sku}</td>
      <td className="px-3 py-2 whitespace-nowrap">
        {row.level === "in" ? "In stock" : <span className="rounded-lg bg-danger px-2 py-0.5 text-xs whitespace-nowrap text-white">{row.level === "low" ? "Low" : "Out of stock"}</span>}
        {row.reserved > 0 && <span className="block text-ink-soft">{row.reserved} reserved</span>}
      </td>
      <td className="px-3 py-2">
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (changed && !busy) save();
          }}
          className="flex items-center gap-2"
        >
          <input
            value={value}
            onChange={(e) => {
              setTyped(e.target.value);
              setProblem("");
            }}
            inputMode="numeric"
            placeholder="–"
            aria-label={`Stock of ${label}`}
            aria-invalid={!!problem}
            aria-describedby={problem ? `stock-${row.id}` : undefined}
            className="field w-24"
          />
          <button type="submit" disabled={!changed || busy} aria-label={`Save stock of ${label}`} className="btn-line">
            {busy ? "Saving…" : "Save"}
          </button>
        </form>
        {problem && (
          <span id={`stock-${row.id}`} role="alert" className="mt-1 block max-w-52 text-sm text-danger">
            {problem}
          </span>
        )}
      </td>
    </tr>
  );
}

export function StockTable({ rows, total, pages, filters, brands }: { rows: StockRow[]; total: number; pages: number; filters: Filters; brands: string[] }) {
  const [message, setMessage] = useState<Message>({ text: "", bad: false });
  const link = (page: number) => `/inventory?${new URLSearchParams({ q: filters.q, brand: filters.brand, level: filters.level, page: String(page) })}`;
  const submit = (e: React.ChangeEvent<HTMLSelectElement>) => e.currentTarget.form?.requestSubmit();

  return (
    <>
      <Form action="/inventory" key={`${filters.q}|${filters.brand}|${filters.level}`} className="mt-6 flex flex-wrap gap-3">
        <input name="q" defaultValue={filters.q} placeholder="Search name or SKU" aria-label="Search sizes" className="field max-w-xs" />
        <select name="brand" defaultValue={filters.brand} onChange={submit} aria-label="Brand" className="field w-auto">
          <option value="">All brands</option>
          {brands.map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
        <select name="level" defaultValue={filters.level} onChange={submit} aria-label="Stock level" className="field w-auto">
          <option value="">All stock</option>
          <option value="both">Low or out of stock</option>
          <option value="low">Low</option>
          <option value="out">Out of stock</option>
          <option value="none">No stock number</option>
        </select>
        <button type="submit" className="btn-line">
          Search
        </button>
        <p className="self-center text-sm text-ink-soft" aria-live="polite">
          {total} {total === 1 ? "size" : "sizes"}
        </p>
      </Form>
      <p role="status" className={message.text ? `mt-4 rounded-lg px-4 py-3 text-sm ${message.bad ? "border border-danger text-danger" : "bg-blush"}` : "sr-only"}>
        {message.text}
      </p>

      <div className="card mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line text-ink-soft">
            <tr>
              {["Photo", "Name", "Brand", "Size", "SKU", "Status", "Stock"].map((h) => (
                <th key={h} scope="col" className="px-3 py-3 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <Row key={row.id} row={row} tell={setMessage} />
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={7} className="px-3 py-8 text-center text-ink-soft">
                  No sizes match.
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
