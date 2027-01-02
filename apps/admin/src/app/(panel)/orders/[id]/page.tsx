import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { money, sizeLabel } from "@perfume/shared";
import { ukTime } from "@perfume/shared/orders";
import { getOrder } from "@perfume/shared/server";
import { requireSession } from "@/lib/session";
import { InvoiceCard } from "@/components/invoice-card";
import { OrderAttention } from "@/components/order-attention";
import { OrderNotes } from "@/components/order-notes";
import { OrderStatusButtons } from "@/components/order-status";
import { StatusMark } from "@/components/status-mark";

export const metadata: Metadata = { title: "Order" };

const WHO = { customer: "by the customer", owner: "by you", time: "automatically, not paid in time", payment: "by the payment" };
const PLACE = { reserved: "Reserved on the shelf", sent: "Left the shelf", none: "Not held" };

const Address = ({ lines }: { lines: string[] }) => <address className="mt-1 not-italic">{lines.filter(Boolean).map((line, i) => <span key={i} className="block">{line}</span>)}</address>;

export default async function OrderPage({ params }: PageProps<"/orders/[id]">) {
  await requireSession();
  const { id } = await params;
  const order = /^\d{1,15}$/.test(id) ? await getOrder(id) : undefined;
  if (!order) notFound();
  const sums = [["Items", order.subtotal], ...(order.discount ? [["Discount", -order.discount]] : []), [order.delivery_name, order.delivery_price]] as [string, number][];

  return (
    <>
      <Link href="/orders" className="text-sm underline">All orders</Link>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-semibold">Order {order.number}</h1>
        <StatusMark status={order.status} />
      </div>
      <p className="mt-2 text-sm text-ink-soft">
        Placed {ukTime(order.created_at)}.{order.pay_before && ` The bottles are kept until ${ukTime(order.pay_before)}. Then the order is cancelled automatically.`}
      </p>

      {order.attention && <OrderAttention id={String(order.id)} text={order.attention} />}

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[2fr_1fr]">
        <div className="min-w-0 space-y-6">
          <section aria-labelledby="items" className="card overflow-x-auto">
            <h2 id="items" className="px-5 pt-5 font-semibold">Items</h2>
            <table className="mt-2 w-full text-left text-sm">
              <thead className="border-b border-line text-ink-soft">
                <tr>
                  {["Photo", "Name", "Size", "SKU", "Price", "Quantity", "Total"].map((h) => (
                    <th key={h} scope="col" className="px-3 py-3 font-medium first:pl-5">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {order.items.map((i) => (
                  <tr key={i.id} className="border-b border-line">
                    <td className="py-2 pr-3 pl-5">
                      {i.image && <Image src={i.image} alt="" width={44} height={56} unoptimized className="h-14 w-11 rounded-lg bg-white object-contain" />}
                    </td>
                    <th scope="row" className="px-3 py-2 font-medium">
                      {i.product_id ? <Link href={`/products/${i.product_id}`} className="hover:underline">{i.name}</Link> : i.name}
                      <span className="block font-normal text-ink-soft">{[i.brand, PLACE[i.stock_state]].filter(Boolean).join(" · ")}</span>
                    </th>
                    <td className="px-3 py-2 whitespace-nowrap">{sizeLabel(i)}</td>
                    <td className="px-3 py-2">{i.sku}</td>
                    <td className="px-3 py-2">{money(i.price)}</td>
                    <td className="px-3 py-2">{i.qty}</td>
                    <td className="px-3 py-2">{money(i.price * i.qty)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <dl className="ml-auto max-w-xs space-y-1 p-5 text-sm">
              {sums.map(([name, amount]) => (
                <div key={name} className="flex justify-between gap-4">
                  <dt>{name}</dt>
                  <dd>{amount ? money(amount) : "Free"}</dd>
                </div>
              ))}
              <div className="flex justify-between gap-4 border-t border-line pt-2 text-base font-semibold">
                <dt>Total</dt>
                <dd>{money(order.total)}</dd>
              </div>
              {order.paid_at && <div className="flex justify-between gap-4 pt-2"><dt>Paid</dt><dd className="text-right">{ukTime(order.paid_at)}<span className="block text-ink-soft">{order.payment_method}</span><span className="block break-all text-ink-soft">{order.payment_id}</span></dd></div>}
              {!!order.refunded && (
                <div className="flex justify-between gap-4 font-semibold">
                  <dt>Refunded{order.refunded_at && ` on ${ukTime(order.refunded_at)}`}</dt>
                  <dd>{money(-order.refunded)}</dd>
                </div>
              )}
              {order.vat_rate !== null && (
                <div className="flex justify-between gap-4 text-ink-soft">
                  <dt>Includes VAT ({order.vat_rate}%)</dt>
                  <dd>{money(order.vat_included ?? 0)}</dd>
                </div>
              )}
            </dl>
          </section>
          <OrderNotes key={`${order.tracking_number}|${order.notes}`} id={String(order.id)} tracking={order.tracking_number} notes={order.notes} />
        </div>

        <div className="space-y-6">
          <OrderStatusButtons id={String(order.id)} number={order.number} status={order.status} next={order.next} />
          {order.invoice && <InvoiceCard id={String(order.id)} invoice={{ ...order.invoice, email_at: order.invoice.email_at && ukTime(order.invoice.email_at) }} to={order.email} />}
          <section aria-labelledby="customer" className="card p-5 text-sm">
            <h2 id="customer" className="text-base font-semibold">Customer</h2>
            <p className="mt-2 font-medium">{order.name}</p>
            <p><a href={`mailto:${order.email}`} className="break-all underline">{order.email}</a></p>
            <p><a href={`tel:${order.phone}`} className="underline">{order.phone}</a></p>
            <h3 className="mt-4 font-semibold">Delivery address</h3>
            <Address lines={[order.name, order.address1, order.address2, order.town, order.county, order.postcode]} />
            <h3 className="mt-4 font-semibold">Billing address</h3>
            {order.billing ? <Address lines={[order.billing.name, order.billing.address1, order.billing.address2, order.billing.town, order.billing.county, order.billing.postcode]} /> : <p className="mt-1">The same</p>}
            {order.terms_accepted_at && <p className="mt-4 text-ink-soft">Accepted the Terms and Returns policy on {ukTime(order.terms_accepted_at)}.</p>}
            <Link href={`/orders?customer=${order.customer_id}`} className="mt-4 inline-block underline">All orders of this customer</Link>
          </section>
          <section aria-labelledby="history" className="card p-5 text-sm">
            <h2 id="history" className="text-base font-semibold">History</h2>
            <ol className="mt-2 space-y-2">
              {order.events.map((e) => (
                <li key={e.id}>
                  <span className="font-medium">{e.status}</span> <span className="text-ink-soft">{WHO[e.who]}, {ukTime(e.at)}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </>
  );
}
