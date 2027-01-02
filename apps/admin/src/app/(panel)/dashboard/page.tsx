import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { money } from "@perfume/shared";
import { ORDER_STATUSES, ukTime, type Best } from "@perfume/shared/orders";
import { getDashboard } from "@perfume/shared/server";
import { dayText, PERIODS, readPeriod } from "@/lib/period";
import { requireSession } from "@/lib/session";
import { StatusMark } from "@/components/status-mark";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  await requireSession();
  const { period, from, to, today, problem } = readPeriod(await searchParams);
  const data = await getDashboard(from, to).catch((e) => {
    console.error("Database read failed:", e instanceof Error ? e.message : "");
  });
  const days = from === to ? dayText(from) : `${dayText(from)} to ${dayText(to)}`;

  return (
    <>
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <nav aria-label="Period" className="mt-6 flex flex-wrap gap-2">
        {Object.entries(PERIODS).map(([key, label]) => (
          <Link key={key} href={`/dashboard?period=${key}`} aria-current={key === period ? "true" : undefined} className={key === period ? "btn" : "btn-line"}>
            {label}
          </Link>
        ))}
      </nav>
      <Form action="/dashboard" key={`${from}|${to}`} className="mt-3 flex flex-wrap items-end gap-3">
        <input type="hidden" name="period" value="custom" />
        <label className="text-sm">
          First day
          <input type="date" name="from" defaultValue={from} max={today} required className="field mt-1 block" />
        </label>
        <label className="text-sm">
          Last day
          <input type="date" name="to" defaultValue={to} max={today} required className="field mt-1 block" />
        </label>
        <button type="submit" className={period === "custom" ? "btn" : "btn-line"}>
          Show these days
        </button>
      </Form>
      {problem && <p role="alert" className="mt-4 text-sm text-danger">{problem}</p>}

      {data ? (
        <>
          <h2 className="mt-8 text-lg font-semibold">Sales and orders</h2>
          <p className="mt-1 text-sm text-ink-soft">{days}, UK time. Only orders that are Paid, Processing, Shipped or Delivered count as sales.</p>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Tile name="Total sales" value={money(data.sales)} about="Perfumes, without delivery" />
            <Tile name="Total revenue" value={money(data.revenue)} about="Perfumes and delivery. Not profit" />
            <Tile name="Total orders" value={data.orders} about={`Of which ${data.paid_orders} ${data.paid_orders === 1 ? "is a sale" : "are sales"}`} />
            <Tile name="Average order value" value={data.average === null ? "–" : money(data.average)} about="Revenue for each sale" />
          </dl>

          <div className="mt-4 grid items-start gap-4 xl:grid-cols-2">
            <section aria-labelledby="statuses" className="card p-5">
              <h3 id="statuses" className="font-semibold">Orders by status</h3>
              <ul className="mt-3 space-y-2 text-sm">
                {ORDER_STATUSES.map((s) => (
                  <li key={s} className="flex items-center justify-between gap-4">
                    <StatusMark status={s} />
                    <span>{data.statuses[s] ?? 0}</span>
                  </li>
                ))}
              </ul>
            </section>
            <BestList title="Best-selling perfumes" rows={data.best_products} />
            <BestList title="Best brands" rows={data.best_brands} unknown="No brand" />
            <BestList title="Best regions" about="Where the perfume is from." rows={data.best_regions} unknown="No region yet" />
          </div>

          <h2 className="mt-10 text-lg font-semibold">The shop now</h2>
          <p className="mt-1 text-sm text-ink-soft">These numbers do not change with the days above.</p>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Tile name="Total products" value={data.products} />
            <Tile name="Active products" value={data.active_products} about="Customers can see them" />
            <Tile name="Hidden (draft) products" value={data.products - data.active_products} about="Customers cannot see them" />
            <Tile name="Out-of-stock sizes" value={data.stock.out} about={`${data.stock.uncounted} sizes have no stock number`} href="/inventory?level=out" />
            <Tile name="Low-stock sizes" value={data.stock.low} about="Same rule as Inventory" href="/inventory?level=low" />
            <Tile name="Total customers" value={data.customers} about="Everybody who placed an order" href="/customers" />
          </dl>

          <div className="mt-4 grid items-start gap-4 xl:grid-cols-2">
            <section aria-labelledby="orders" className="card p-5">
              <h3 id="orders" className="font-semibold">Recent orders</h3>
              <ul className="mt-2 divide-y divide-line text-sm">
                {data.recent_orders.map((o) => (
                  <li key={o.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                    <div className="min-w-40 flex-1">
                      <Link href={`/orders/${o.id}`} className="font-medium underline">{o.number}</Link> {o.name}
                      <span className="block text-ink-soft">{ukTime(o.created_at)}</span>
                    </div>
                    <span>{money(o.total)}</span>
                    <StatusMark status={o.status} />
                  </li>
                ))}
              </ul>
              {!data.recent_orders.length && <p className="text-sm text-ink-soft">No orders yet.</p>}
            </section>
            <section aria-labelledby="customers" className="card p-5">
              <h3 id="customers" className="font-semibold">Recent customers</h3>
              <ul className="mt-2 divide-y divide-line text-sm">
                {data.recent_customers.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
                    <div className="min-w-40 flex-1">
                      <Link href={`/orders?customer=${c.id}`} className="font-medium underline">{c.name}</Link>
                      <span className="block break-all text-ink-soft">{c.email}</span>
                    </div>
                    <span className="text-ink-soft">{ukTime(c.last_order_at)}</span>
                  </li>
                ))}
              </ul>
              {!data.recent_customers.length && <p className="text-sm text-ink-soft">No customers yet.</p>}
            </section>
          </div>
        </>
      ) : (
        <p role="alert" className="card mt-6 p-6 text-danger">The database could not be reached. Reload to try again.</p>
      )}
    </>
  );
}

function Tile({ name, value, about, href }: { name: string; value: string | number; about?: string; href?: string }) {
  return (
    <div className="card p-5">
      <dt className="text-sm text-ink-soft">{href ? <Link href={href} className="underline">{name}</Link> : name}</dt>
      <dd className="mt-1 text-2xl font-semibold">{value}</dd>
      {about && <dd className="mt-1 text-sm text-ink-soft">{about}</dd>}
    </div>
  );
}

function BestList({ title, about, rows, unknown }: { title: string; about?: string; rows: Best[]; unknown?: string }) {
  return (
    <section aria-label={title} className="card p-5">
      <h3 className="font-semibold">{title}</h3>
      {about && <p className="text-sm text-ink-soft">{about}</p>}
      {rows.length ? (
        <table className="mt-2 w-full text-left text-sm">
          <thead className="border-b border-line text-ink-soft">
            <tr>
              <th scope="col" className="py-2 pr-3 font-medium">Name</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Sold</th>
              <th scope="col" className="py-2 pl-3 text-right font-medium">Money</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-b border-line last:border-0">
                <th scope="row" className="py-2 pr-3 font-medium">{r.name || unknown}</th>
                <td className="px-3 py-2 text-right">{r.qty}</td>
                <td className="py-2 pl-3 text-right">{money(r.money)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="mt-2 text-sm text-ink-soft">No sales in these days.</p>
      )}
    </section>
  );
}
