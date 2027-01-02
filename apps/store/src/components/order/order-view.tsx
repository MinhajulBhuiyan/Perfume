import Link from "next/link";
import { ukTime, type SeenOrder } from "@perfume/shared/orders";
import { Totals } from "@/components/checkout/totals";
import { Photo } from "@/components/product/photo";
import { money, sizeLabel } from "@/data/products";

/** What the status means for the customer. */
export const aboutOrder = (o: SeenOrder): string => {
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

/** The browser saves the PDF. Not a Link: it is not a page. */
export const InvoiceLink = ({ href }: { href: string }) => <a href={href} className="btn btn-line mt-6">Download invoice (PDF)</a>;

const Address = ({ lines }: { lines: string[] }) => <address className="type-body not-italic">{lines.filter(Boolean).map((line, i) => <span key={i} className="block">{line}</span>)}</address>;

/** What was ordered, and where it goes. */
export function OrderView({ order }: { order: SeenOrder }) {
  return (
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
        <Address lines={[order.name, ...order.address]} />
        <p className="type-body mt-4">{order.delivery_name}</p>
        <p className="type-small mt-4 text-muted-foreground">{order.email}<br />{order.phone}</p>
        {order.billing && <><h2 className="type-h3 mt-8 mb-3">Billing address</h2><Address lines={order.billing} /></>}
        {order.paid_at && <><h2 className="type-h3 mt-8 mb-3">Payment</h2><p className="type-body">Paid on {ukTime(order.paid_at)}{order.payment_method && ` by ${order.payment_method}`}.</p></>}
        {!!order.refunded && order.refunded_at && <p className="type-body mt-2">We paid {money(order.refunded)} back on {ukTime(order.refunded_at)}.</p>}
        <Link href="/shop" className="btn btn-line mt-8">Back to the shop</Link>
      </section>
    </div>
  );
}
