import type { Metadata } from "next";
import Link from "next/link";
import { ukTime } from "@perfume/shared/orders";
import { myOrders } from "@perfume/shared/server";
import { money } from "@/data/products";
import { requireAccount } from "@/lib/account";
import { askInTurn } from "@/lib/ask";
import { main } from "@/lib/parts";

export const metadata: Metadata = { title: "Your orders" };

const PER_PAGE = 20; // as in the database

export default async function OrdersPage({ searchParams }: PageProps<"/account">) {
  const { token } = await requireAccount();
  const page = Math.min(1000, Math.max(1, Math.floor(Number((await searchParams).page) || 1)));
  const { total, orders } = (await main("account, orders", askInTurn(() => myOrders(token, page)))) ?? { total: 0, orders: [] };
  const pages = Math.ceil(total / PER_PAGE);
  return (
    <>
      <h1 className="type-h3 mb-5">Your orders</h1>
      {orders.length ? (
        <ul className="border-t">
          {orders.map((o) => (
            <li key={o.number} className="border-b">
              <Link href={`/account/orders/${o.number}`} className="group flex flex-wrap items-center gap-x-8 gap-y-1 py-5">
                <span className="min-w-36 flex-1">
                  <span className="link font-medium">{o.number}</span>
                  <span className="type-small block text-muted-foreground">{ukTime(o.created_at)}</span>
                </span>
                <span className="type-small">{o.items} {o.items === 1 ? "item" : "items"}</span>
                <span>{money(o.total)}</span>
                <span className="type-small rounded-full bg-blush px-4 py-1.5">{o.status}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <p className="type-body">{total ? "There are no orders on this page." : "You have no orders yet."}</p>
          <Link href="/shop" className="btn btn-solid mt-8">Browse perfumes</Link>
        </>
      )}
      {pages > 1 && (
        <nav aria-label="Pages" className="type-small mt-8 flex items-center gap-5">
          {page > 1 && <Link href={`/account?page=${Math.min(page - 1, pages)}`} className="btn btn-line">Newer</Link>}
          Page {Math.min(page, pages)} of {pages}
          {page < pages && <Link href={`/account?page=${page + 1}`} className="btn btn-line">Older</Link>}
        </nav>
      )}
    </>
  );
}
