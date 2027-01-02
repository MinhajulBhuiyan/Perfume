import type { Metadata } from "next";
import Link from "next/link";
import { money } from "@perfume/shared";
import { isStatus, ukTime } from "@perfume/shared/orders";
import { findOrders, getPaymentProblems } from "@perfume/shared/server";
import { requireSession } from "@/lib/session";
import { OrderFilters } from "@/components/order-filters";
import { Pages } from "@/components/pages";
import { StatusMark } from "@/components/status-mark";

export const metadata: Metadata = { title: "Orders" };

const PER_PAGE = 50;

export default async function OrdersPage({ searchParams }: PageProps<"/orders">) {
  await requireSession();
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
  const filters = { q: one(params.q), status: isStatus(params.status) ? params.status : "", customer: /^\d{1,15}$/.test(one(params.customer)) ? one(params.customer) : "" };
  const page = Math.min(10000, Math.max(1, Math.floor(Number(one(params.page)) || 1)));
  const failed = (e: unknown) => console.error("Database read failed:", e instanceof Error ? e.message : "");
  const [found, problems] = await Promise.all([findOrders({ ...filters, page, perPage: PER_PAGE }).catch(failed), getPaymentProblems().catch(failed)]);

  return (
    <>
      <h1 className="text-2xl font-semibold">Orders</h1>
      {!!problems?.length && (
        <section aria-label="Needs attention" className="mt-4 rounded-lg border border-danger px-4 py-3 text-sm text-danger">
          <ul className="space-y-1">
            {problems.map((p, i) => <li key={i}><Link href={`/orders/${p.id}`} className="font-medium underline">{p.number}</Link>: {p.what}</li>)}
          </ul>
        </section>
      )}
      {filters.customer && (
        <p className="mt-2 text-sm text-ink-soft">
          Orders of one customer. <Link href="/orders" className="underline">Show all orders</Link>
        </p>
      )}
      {found ? (
        <>
          <OrderFilters {...filters} total={found.total} />
          <div className="card mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-ink-soft">
                <tr>
                  {["Order", "Date", "Customer", "Postcode", "Items", "Total", "Status"].map((h) => (
                    <th key={h} scope="col" className="px-3 py-3 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {found.orders.map((o) => (
                  <tr key={o.id} className="border-b border-line last:border-0">
                    <th scope="row" className="px-3 py-2 font-medium whitespace-nowrap">
                      <Link href={`/orders/${o.id}`} className="inline-block py-2 underline">
                        {o.number}
                      </Link>
                    </th>
                    <td className="px-3 py-2 whitespace-nowrap">{ukTime(o.created_at)}</td>
                    <td className="px-3 py-2">
                      {o.name}
                      <span className="block text-ink-soft">{o.email}</span>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">{o.postcode}</td>
                    <td className="px-3 py-2">{o.items}</td>
                    <td className="px-3 py-2">{money(o.total)}</td>
                    <td className="px-3 py-2">
                      <StatusMark status={o.status} />
                    </td>
                  </tr>
                ))}
                {!found.orders.length && (
                  <tr>
                    <td colSpan={7} className="px-3 py-8 text-center text-ink-soft">
                      {filters.q || filters.status || filters.customer ? "No orders match." : "No orders yet."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <Pages page={page} pages={Math.ceil(found.total / PER_PAGE)} link={(n) => `/orders?${new URLSearchParams({ ...filters, page: String(n) })}`} />
        </>
      ) : (
        <p role="alert" className="card mt-6 p-6 text-danger">The database could not be reached. Reload to try again.</p>
      )}
    </>
  );
}
