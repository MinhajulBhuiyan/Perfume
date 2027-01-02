import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { shopCheckout } from "@perfume/shared/server";
import { CheckoutForm } from "@/components/checkout/checkout-form";
import { getAccount } from "@/lib/account";
import { askInTurn } from "@/lib/ask";
import { extra, main } from "@/lib/parts";
import { HIDDEN } from "@/lib/seo";

export const metadata: Metadata = { title: "Checkout", robots: HIDDEN };

export default async function CheckoutPage({ searchParams }: PageProps<"/checkout">) {
  await connection();
  // Not from the memory: a new delivery price or parcel limit counts at once.
  const checkout = await main("checkout, delivery methods", askInTurn(shopCheckout));
  if (!checkout.open) notFound();
  const mine = checkout.accounts ? await extra("checkout, who is logged in", getAccount()) : undefined;
  return (
    <div className="shell pt-26 pb-16 md:pb-24">
      <h1 className="type-h1 mb-10">Checkout</h1>
      <CheckoutForm limits={checkout.max_ml && checkout.max_bottles ? { ml: checkout.max_ml, bottles: checkout.max_bottles } : undefined} methods={checkout.methods} vatRate={checkout.vat_rate} accounts={checkout.accounts ?? false} account={mine?.account} back={(await searchParams).back === "1"} />
    </div>
  );
}
