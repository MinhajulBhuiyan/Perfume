import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { shopOrder } from "@perfume/shared/server";
import { ukTime, type SeenOrder } from "@perfume/shared/orders";
import { Totals } from "@/components/checkout/totals";
import { Photo } from "@/components/product/photo";
import { money, sizeLabel } from "@/data/products";
import { askInTurn } from "@/lib/ask";
import { main } from "@/lib/parts";

// The address of this page is the only key to it: never in a search engine, and not told to other websites.
export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false }, referrer: "no-referrer" };

const about = (o: SeenOrder): string => {
  switch (o.status) {
    case "Awaiting payment":
      return `Your order is saved and is waiting for payment. No payment has been taken.${o.pay_before ? ` We keep your items for you until ${ukTime(o.pay_before)}.` : ""}`;
    case "Paid": return "Your payment has arrived. We will get your order ready.";
    case "Processing": return "We are getting your order ready.";
    case "Shipped": return "Your order is on its way.";
    case "Delivered": return "Your order has been delivered.";
    case "Cancelled": return "This order is cancelled. We no longer keep the items for you.";
    case "Returned": return "Your items came back to us.";
    case "Refunded": return "This order has been refunded.";
  }
};

export default async function OrderPage({ params }: PageProps<"/order/[key]">) {
  await connection();
  const { key } = await params;
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(key)) notFound();
  const order = await main("the page of an order", askInTurn(() => shopOrder(key)));
  if (!order) notFound();

  return (
    <div className="shell pt-26 pb-16 md:pb-24">
      <h1 className="type-h1">{order.status === "Awaiting payment" ? "Thank you" : "Your order"}</h1>
      <p className="type-h3 mt-6">Order number {order.number}</p>
      <p className="type-body mt-3 max-w-2xl">{about(order)}</p>
      <p className="type-small mt-3 max-w-2xl text-muted-foreground">Save this page, or write down your order number. This page always shows the newest status.</p>
      {order.tracking_number && <p className="type-body mt-3">Tracking number: <span className="font-medium">{order.tracking_number}</span></p>}

      <div className="mt-12 grid items-start gap-10 lg:grid-cols-[1.4fr_1fr] lg:gap-16">
        <section aria-labelledby="items" className="rounded-2xl border p-6">
          <h2 id="items" className="type-h3 mb-2">What you ordered</h2>
          <ul>
            {order.items.map((i) => (
              <li key={`${i.name}-${sizeLabel(i)}`} className="flex gap-4 border-b py-4">
                <Photo src={i.image} alt="" sizes="64px" style={{ backgroundColor: "#fff" }} imageClassName="object-contain" className="aspect-square w-16 shrink-0 self-start overflow-hidden rounded-xl" />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{i.name}</p>
                  <p className="type-small text-muted-foreground">{i.brand && `${i.brand} · `}{sizeLabel(i)}</p>
                  <p className="type-small text-muted-foreground">{i.qty} × {money(i.price)}</p>
                </div>
                <p>{money(i.price * i.qty)}</p>
              </li>
            ))}
          </ul>
          <Totals subtotal={order.subtotal} discount={order.discount} delivery={order.delivery_price} total={order.total} vatRate={order.vat_rate} vat={order.vat_included} />
        </section>
        <section aria-labelledby="address">
          <h2 id="address" className="type-h3 mb-3">Delivery</h2>
          <address className="type-body not-italic">
            {[order.name, ...order.address].filter(Boolean).map((line, i) => <span key={i} className="block">{line}</span>)}
          </address>
          <p className="type-body mt-4">{order.delivery_name}</p>
          <p className="type-small mt-4 text-muted-foreground">{order.email}<br />{order.phone}</p>
          <Link href="/shop" className="btn btn-line mt-8">Back to the shop</Link>
        </section>
      </div>
    </div>
  );
}
