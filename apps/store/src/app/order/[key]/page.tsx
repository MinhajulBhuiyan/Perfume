import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { shopOrder } from "@perfume/shared/server";
import { aboutOrder, OrderView } from "@/components/order/order-view";
import { getAccount } from "@/lib/account";
import { askInTurn } from "@/lib/ask";
import { getCheckout } from "@/lib/catalog";
import { extra, main } from "@/lib/parts";

// The address of this page is the only key to it: never in a search engine, and not told to other websites.
export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function OrderPage({ params }: PageProps<"/order/[key]">) {
  await connection();
  const { key } = await params;
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(key)) notFound();
  const order = await main("the page of an order", askInTurn(() => shopOrder(key)));
  if (!order) notFound();
  const accounts = (await extra("order, are there accounts", getCheckout()))?.accounts;
  const mine = accounts && (await extra("order, is somebody logged in", getAccount()));

  return (
    <div className="shell pt-26 pb-16 md:pb-24">
      <h1 className="type-h1">{order.status === "Awaiting payment" ? "Thank you" : "Your order"}</h1>
      <p className="type-h3 mt-6">Order number {order.number}</p>
      <p className="type-body mt-3 max-w-2xl">{aboutOrder(order)}</p>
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
