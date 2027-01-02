import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { shopOrder } from "@perfume/shared/server";
import { aboutOrder, InvoiceLink, OrderView } from "@/components/order/order-view";
import { PayNow } from "@/components/order/pay-now";
import { PaymentWait } from "@/components/order/payment-wait";
import { getAccount } from "@/lib/account";
import { askInTurn } from "@/lib/ask";
import { getCheckout } from "@/lib/catalog";
import { extra, main } from "@/lib/parts";
import { EmptyPaid } from "@/lib/paying";
import { isKey } from "@/lib/payment";

// The address of this page is the only key to it: never in a search engine, and not told to other websites.
export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function OrderPage({ params, searchParams }: PageProps<"/order/[key]">) {
  await connection();
  const { key } = await params;
  if (!isKey(key)) notFound();
  const order = await main("the page of an order", askInTurn(() => shopOrder(key)));
  if (!order) notFound();
  const unpaid = order.status === "Awaiting payment";
  // Only the words on the page. Whether an order is paid is what the database says, never the address of this page.
  const back = unpaid && (await searchParams).paid === "1";
  const accounts = (await extra("order, are there accounts", getCheckout()))?.accounts;
  const mine = accounts && (await extra("order, is somebody logged in", getAccount()));

  return (
    <div className="shell pt-26 pb-16 md:pb-24">
      <h1 className="type-h1">{order.status === "Paid" || back ? "Thank you" : "Your order"}</h1>
      <p className="type-h3 mt-6">Order number {order.number}</p>
      {back ? <PaymentWait /> : <p className="type-body mt-3 max-w-2xl">{aboutOrder(order)}</p>}
      {unpaid && !back && order.pay_before && <PayNow orderKey={key} />}
      {order.paid_at && <EmptyPaid orderKey={key} />}
      {order.invoice && <InvoiceLink href={`/order/${key}/invoice`} />}
      <p className="type-small mt-3 max-w-2xl text-muted-foreground">Save this page, or write down your order number. This page always shows the newest status.</p>
      {order.tracking_number && <p className="type-body mt-3">Tracking number: <span className="font-medium">{order.tracking_number}</span></p>}

      {accounts && (
        <aside className="type-small mt-8 max-w-2xl rounded-2xl bg-blush p-5">
          {mine ? <Link href="/account" className="link font-medium">See all your orders</Link> : <>Would you like to see your orders in one place? <Link href={`/account/register?order=${key}`} className="link font-medium">Create an account</Link>. You do not need one.</>}
        </aside>
      )}
      <OrderView order={order} />
    </div>
  );
}
