import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ukTime } from "@perfume/shared/orders";
import { myOrder } from "@perfume/shared/server";
import { aboutOrder, InvoiceLink, OrderView } from "@/components/order/order-view";
import { requireAccount } from "@/lib/account";
import { askInTurn } from "@/lib/ask";
import { main } from "@/lib/parts";

export const metadata: Metadata = { title: "Your order" };

export default async function MyOrderPage({ params }: PageProps<"/account/orders/[number]">) {
  const { token } = await requireAccount();
  const { number } = await params;
  // An order of somebody else is not found, just like one that is not there.
  const order = /^SP-\d{1,15}$/.test(number) ? await main("account, one order", askInTurn(() => myOrder(token, number))) : undefined;
  if (!order) notFound();
  return (
    <>
      <Link href="/account" className="link type-label text-muted-foreground">All orders</Link>
      <h1 className="type-h3 mt-5">Order {order.number}</h1>
      <p className="type-body mt-3 max-w-2xl">{aboutOrder(order)}</p>
      {order.invoice && <InvoiceLink href={`/account/orders/${order.number}/invoice`} />}
      <section aria-labelledby="steps" className="mt-8">
        <h2 id="steps" className="type-h3 mb-3">Where is it?</h2>
        {order.tracking_number && <p className="type-body mb-3">Tracking number: <span className="font-medium">{order.tracking_number}</span></p>}
        <ol className="type-body space-y-2">
          {order.steps.map((s, i) => (
            <li key={i}>
              <span className={i === order.steps.length - 1 ? "font-medium" : ""}>{i === 0 ? "Order placed" : s.status}</span> <span className="type-small text-muted-foreground">{ukTime(s.at)}</span>
            </li>
          ))}
        </ol>
      </section>
      <OrderView order={order} />
    </>
  );
}
