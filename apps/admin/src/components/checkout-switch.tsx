"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { switchCheckout } from "@/lib/order-actions";

type Props = { open: boolean; running: boolean; lastRun: string | null; forSale: number; uncounted: number; ready: boolean; tooLarge: number; missing?: string[]; pay?: "test" | "live"; messages: boolean; mail: boolean };

/** Opens and closes checkout in the shop, and says first what is not ready for it. */
export function CheckoutSwitch({ open, running, lastRun, forSale, uncounted, ready, tooLarge, missing: needs = [], pay, messages, mail }: Props) {
  const [problem, setProblem] = useState("");
  const [busy, startSwitching] = useTransition();
  const sizes = (n: number) => `${n} ${n === 1 ? "size" : "sizes"}`;
  const missing = uncounted ? `${uncounted} of ${sizes(forSale)} have no stock number, so customers cannot order them.` : `All ${sizes(forSale)} have a stock number.`;

  const flip = () => {
    const question = open
      ? "Close checkout? Customers cannot place orders any more. Orders that are there stay."
      : `Open checkout in the shop for everybody?\n\n${missing}\n\n${pay === "live" ? "Customers pay with real money." : "Stripe is in TEST mode: no real money is taken, so this is not for real customers yet."}`;
    if (!window.confirm(question)) return;
    setProblem("");
    startSwitching(async () => setProblem((await switchCheckout(!open)) ?? ""));
  };

  return (
    <section aria-labelledby="switch" className="card p-5">
      <h2 id="switch" className="font-semibold">Checkout is {open ? "ON" : "OFF"}</h2>
      <p className="mt-1 text-sm text-ink-soft">{open ? "Customers can place orders. It can take up to a minute before every page shows a change." : "The shop looks as before, and nobody can place an order."}</p>
      <ul className="mt-4 space-y-2 text-sm">
        <li className={uncounted ? "font-medium text-danger" : ""}>
          {missing} {uncounted > 0 && <Link href="/inventory?level=none" className="underline">Show them</Link>}
        </li>
        <li className={ready ? "" : "font-medium text-danger"}>{ready ? "There is an active delivery method." : "There is no active delivery method with a price yet. Add one below."}</li>
        <li className={running ? "" : "font-medium text-danger"}>{running ? `The automatic cancellation of unpaid orders works. Last run: ${lastRun}.` : `The automatic cancellation of unpaid orders is not running.${lastRun ? ` Last run: ${lastRun}.` : ""}`}</li>
        {tooLarge > 0 && <li>{sizes(tooLarge)} {tooLarge === 1 ? "is" : "are"} over the <Link href="/business" className="underline">parcel limits</Link>, so customers cannot order {tooLarge === 1 ? "it" : "them"}.</li>}
        <li className={pay && messages ? "" : "font-medium text-danger"}>
          {!pay ? "The Stripe key is not set here, so nobody can pay yet (STRIPE_SECRET_KEY)." : !messages ? "The secret for the messages of Stripe is not set, so an order would never become Paid (STRIPE_WEBHOOK_SECRET)." : pay === "live" ? "Stripe is ready. Customers pay with real money." : "Stripe is ready in TEST mode: no real money is taken."}
        </li>
        <li className={mail ? "" : "font-medium text-danger"}>{mail ? "Emails with the invoice are set up." : "Emails with the invoice are not set up yet (GMAIL_USER and GMAIL_APP_PASSWORD). Orders work without them."}</li>
        {needs.length > 0 && (
          <li className="font-medium text-danger">
            Still missing: {needs.join(", ")}. See <Link href="/business" className="underline">Business and invoices</Link> and <Link href="/pages" className="underline">Information pages</Link>.
          </li>
        )}
      </ul>
      {problem && <p role="alert" className="mt-4 rounded-lg border border-danger px-4 py-3 text-sm text-danger">{problem}</p>}
      <button type="button" disabled={busy} onClick={flip} className={`${open ? "btn" : "btn-line"} mt-4`}>{busy ? "One moment…" : open ? "Turn checkout off" : "Turn checkout on"}</button>
    </section>
  );
}
