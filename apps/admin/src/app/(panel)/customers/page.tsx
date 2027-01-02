import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { money } from "@perfume/shared";
import { ukTime } from "@perfume/shared/orders";
import { findCustomers } from "@perfume/shared/server";
import { requireSession } from "@/lib/session";
import { Pages } from "@/components/pages";

export const metadata: Metadata = { title: "Customers" };

const PER_PAGE = 50;

export default async function CustomersPage({ searchParams }: PageProps<"/customers">) {
  await requireSession();
  const { q: typed, page: rawPage } = await searchParams;
  const q = typeof typed === "string" ? typed : "";
  const page = Math.min(10000, Math.max(1, Math.floor(Number(rawPage) || 1)));
  const found = await findCustomers({ q, page, perPage: PER_PAGE }).catch((e) => {
    console.error("Database read failed:", e instanceof Error ? e.message : "");
  });

  return (
    <>
      <h1 className="text-2xl font-semibold">Customers</h1>
      <p className="mt-2 text-sm text-ink-soft">Everybody who placed an order, one line for each email address. “Spent” counts orders that are paid and not cancelled, returned or refunded.</p>
      {found ? (
        <>
          <Form action="/customers" key={q} className="mt-6 flex flex-wrap gap-3">
            <input name="q" defaultValue={q} placeholder="Name, email or phone" aria-label="Search customers" className="field max-w-xs" />
            <button type="submit" className="btn-line">Search</button>
            <p className="self-center text-sm text-ink-soft" aria-live="polite">{found.total} {found.total === 1 ? "customer" : "customers"}</p>
          </Form>
          <div className="card mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-ink-soft">
                <tr>
                  {["Name", "Email", "Phone", "Orders", "Spent", "Last order"].map((h) => (
                    <th key={h} scope="col" className="px-3 py-3 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {found.customers.map((c) => (
                  <tr key={c.id} className="border-b border-line last:border-0">
                    <th scope="row" className="px-3 py-2 font-medium">{c.name}</th>
                    <td className="px-3 py-2">{c.email}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{c.phone}</td>
                    <td className="px-3 py-2">
                      <Link href={`/orders?customer=${c.id}`} aria-label={`${c.orders} orders of ${c.name}`} className="inline-block py-2 underline">{c.orders}</Link>
                    </td>
                    <td className="px-3 py-2">{money(c.spent)}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{ukTime(c.last_order_at)}</td>
                  </tr>
                ))}
                {!found.customers.length && (
                  <tr>
                    <td colSpan={6} className="px-3 py-8 text-center text-ink-soft">{q ? "No customers match." : "No customers yet."}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <Pages page={page} pages={Math.ceil(found.total / PER_PAGE)} link={(n) => `/customers?${new URLSearchParams({ q, page: String(n) })}`} />
        </>
      ) : (
        <p role="alert" className="card mt-6 p-6 text-danger">The database could not be reached. Reload to try again.</p>
      )}
    </>
  );
}
