"use client";

import { useState, useTransition } from "react";
import { money } from "@perfume/shared";
import type { DeliveryMethod } from "@perfume/shared/orders";
import { deleteDelivery } from "@/lib/order-actions";
import { SmallForm } from "./small-form";

const typed = (m?: DeliveryMethod) => ({ name: m?.name ?? "", note: m?.note ?? "", price: String(m?.price ?? ""), free_over: String(m?.free_over ?? ""), position: String(m?.position ?? 1), active: m?.active ? "yes" : "" });

export function DeliveryMethods({ methods }: { methods: DeliveryMethod[] }) {
  const [editing, setEditing] = useState<number | "new">();
  const [problem, setProblem] = useState("");
  const [busy, startDeleting] = useTransition();
  const close = () => setEditing(undefined);

  const remove = (m: DeliveryMethod) => {
    if (!window.confirm(`Delete “${m.name}”? Orders that used it stay as they are.`)) return;
    startDeleting(async () => setProblem((await deleteDelivery(String(m.id))) ?? ""));
  };

  return (
    <section aria-labelledby="delivery" className="card p-5">
      <h2 id="delivery" className="font-semibold">Delivery methods</h2>
      {problem && <p role="alert" className="mt-3 text-sm text-danger">{problem}</p>}
      {!methods.length && editing !== "new" && <p className="mt-2 text-sm text-ink-soft">None yet. Add the ways of delivery that your courier offers, with your own prices.</p>}
      <ul className="mt-2 divide-y divide-line">
        {methods.map((m) => (
          <li key={m.id} className="py-4">
            {editing === m.id ? (
              <SmallForm what="delivery" id={String(m.id)} values={typed(m)} button="Save delivery method" onDone={close} />
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-48 flex-1 text-sm">
                  <p className="font-medium">
                    {m.name} {!m.active && <span className="ml-1 rounded-full bg-blush px-2 py-0.5 text-xs font-normal">Not active</span>}
                  </p>
                  <p className="text-ink-soft">{[m.price === null ? "No price yet" : m.price ? money(m.price) : "Free", m.free_over !== null && `free from ${money(m.free_over)}`, m.note].filter(Boolean).join(" · ")}</p>
                </div>
                <button type="button" onClick={() => setEditing(m.id)} aria-label={`Edit ${m.name}`} className="btn-line">Edit</button>
                <button type="button" disabled={busy} onClick={() => remove(m)} aria-label={`Delete ${m.name}`} className="btn-line">Delete</button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {editing === "new" ? <SmallForm what="delivery" values={typed()} button="Save delivery method" onDone={close} /> : <button type="button" onClick={() => setEditing("new")} className="btn-line mt-3">Add a delivery method</button>}
    </section>
  );
}
