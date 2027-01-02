"use client";

import Form from "next/form";
import { ORDER_STATUSES } from "@perfume/shared/orders";

type Props = { q: string; status: string; customer: string; total: number };

export function OrderFilters({ q, status, customer, total }: Props) {
  return (
    <Form action="/orders" key={`${q}|${status}|${customer}`} className="mt-6 flex flex-wrap gap-3">
      <input name="q" defaultValue={q} placeholder="Number, name, email, phone, postcode" aria-label="Search orders" className="field max-w-sm" />
      {customer && <input type="hidden" name="customer" value={customer} />}
      <select name="status" defaultValue={status} onChange={(e) => e.currentTarget.form?.requestSubmit()} aria-label="Status" className="field w-auto">
        <option value="">All statuses</option>
        {ORDER_STATUSES.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      <button type="submit" className="btn-line">
        Search
      </button>
      <p className="self-center text-sm text-ink-soft" aria-live="polite">
        {total} {total === 1 ? "order" : "orders"}
      </p>
    </Form>
  );
}
