"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { payOrder } from "@/lib/checkout-actions";

/** For an order that is placed but not paid. */
export function PayNow({ orderKey }: { orderKey: string }) {
  const router = useRouter();
  const [problem, setProblem] = useState("");
  const [busy, startPaying] = useTransition();
  const pay = () =>
    startPaying(async () => {
      setProblem("");
      const answer = await payOrder(orderKey).catch(() => undefined);
      if (answer?.url) return location.assign(answer.url);
      if (answer?.status === "Paid") return router.push(`/order/${orderKey}?paid=1`);
      if (answer?.status && answer.status !== "closed") return router.refresh();
      setProblem(answer?.status === "closed" ? "The time to pay for this order is over. No money was taken. Cancel it and order again." : "The payment page did not open. No money was taken. Please try again.");
    });
  return (
    <div className="mt-6">
      {problem && <p role="alert" className="type-small mb-4 max-w-2xl rounded-2xl bg-blush p-4">{problem}</p>}
      <div className="flex flex-wrap items-center gap-5">
        <button type="button" disabled={busy} onClick={pay} className="btn btn-solid disabled:cursor-default disabled:opacity-60">{busy ? "One moment…" : "Pay now"}</button>
        {/* Not a Link: it must not be opened before somebody presses it. */}
        <a href={`/order/${orderKey}/cancel`} className="link type-label">Cancel this order</a>
      </div>
    </div>
  );
}
