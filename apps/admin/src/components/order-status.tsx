"use client";

import { useState, useTransition } from "react";
import { ORDER_STATUSES, type OrderStatus } from "@perfume/shared/orders";
import { changeStatus } from "@/lib/order-actions";

type Props = { id: string; number: string; status: OrderStatus; next: OrderStatus[]; sent: boolean };
type Step = { to: OrderStatus; label: string; ask?: string; restock?: boolean };

const USUAL: OrderStatus[] = ["Awaiting payment", "Paid", "Processing", "Shipped", "Delivered"];

/** The steps an order can take now. What each one does with the stock is said before it is done. */
function steps({ number, status, next, sent }: Props): Step[] {
  return next.flatMap((to): Step[] => {
    if (to === "Returned")
      return [
        { to, restock: true, label: "Returned, put back in stock", ask: `Order ${number} is returned and the bottles go back in stock. Only for bottles that can be sold again.` },
        { to, restock: false, label: "Returned, not back in stock", ask: `Order ${number} is returned. The stock does not change.` },
      ];
    if (to === "Cancelled") return [{ to, label: "Cancel the order", ask: `Cancel order ${number}? The bottles can be sold again.${status === "Awaiting payment" ? "" : " This sends no money back: do that yourself."}` }];
    if (to === "Refunded") return [{ to, label: "Mark as Refunded", ask: `Mark order ${number} as refunded? This sends no money back: do that yourself. ${sent ? "The stock does not change." : "The bottles can be sold again."}` }];
    if (status === "Cancelled") return [{ to, label: `Open again as ${to}`, ask: `Open order ${number} again? The bottles are reserved again, if there are enough.` }];
    const back = USUAL.indexOf(to) < ORDER_STATUSES.indexOf(status);
    if (back) return [{ to, label: `Back to ${to}`, ask: `Put order ${number} back to “${to}”?${status === "Shipped" ? " The bottles are counted as on the shelf again." : ""}` }];
    return [{ to, label: `Mark as ${to}`, ...(to === "Shipped" ? { ask: `Mark order ${number} as shipped? The bottles are taken off the stock.` } : {}) }];
  });
}

export function OrderStatusButtons(props: Props) {
  const [problem, setProblem] = useState("");
  const [busy, startChanging] = useTransition();
  const all = steps(props);

  const go = (step: Step) => {
    if (step.ask && !window.confirm(step.ask)) return;
    setProblem("");
    startChanging(async () => setProblem((await changeStatus(props.id, props.status, step.to, step.restock === true)) ?? ""));
  };

  return (
    <section aria-labelledby="status" className="card p-5">
      <h2 id="status" className="font-semibold">Status: {props.status}</h2>
      {problem && <p role="alert" className="mt-3 rounded-lg border border-danger px-4 py-3 text-sm text-danger">{problem}</p>}
      <div className="mt-3 flex flex-col gap-2">
        {all.map((step, i) => (
          <button key={step.label} type="button" disabled={busy} onClick={() => go(step)} className={i === 0 && USUAL.includes(step.to) && props.status !== "Cancelled" ? "btn" : "btn-line"}>
            {step.label}
          </button>
        ))}
        {!all.length && <p className="text-sm text-ink-soft">This order is finished.</p>}
      </div>
    </section>
  );
}
