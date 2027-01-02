"use client";

import { useState, useTransition } from "react";
import type { FullOrder } from "@perfume/shared/orders";
import { sendInvoiceAgain } from "@/lib/order-actions";

type Props = { id: string; invoice: NonNullable<FullOrder["invoice"]>; to: string };

/** The invoice of an order: see it, print it, save it, and its email. */
export function InvoiceCard({ id, invoice, to }: Props) {
  const [problem, setProblem] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, startSending] = useTransition();
  const link = `/orders/${id}/invoice`;
  const { email_state: state, email_at: at } = invoice;

  const print = async () => {
    setProblem("");
    try {
      const answer = await fetch(link);
      if (!answer.ok || !answer.headers.get("content-type")?.includes("pdf")) throw new Error();
      const frame = document.createElement("iframe");
      frame.src = URL.createObjectURL(await answer.blob());
      frame.hidden = true;
      frame.onload = () => {
        frame.contentWindow?.focus();
        frame.contentWindow?.print();
      };
      document.body.append(frame);
    } catch {
      setProblem("The invoice did not open. Press View and print it from there.");
    }
  };
  const send = () => {
    if (!window.confirm(`Send the order confirmation with the invoice to ${to}?`)) return;
    setProblem("");
    setSent(false);
    startSending(async () => {
      const wrong = await sendInvoiceAgain(id).catch(() => "The panel did not answer. Try again.");
      setProblem(wrong ?? "");
      setSent(!wrong);
    });
  };

  return (
    <section aria-labelledby="invoice" className="card p-5 text-sm">
      <h2 id="invoice" className="text-base font-semibold">Invoice {invoice.number}</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        <a href={link} target="_blank" className="btn-line">View</a>
        <button type="button" onClick={print} className="btn-line">Print</button>
        <a href={`${link}?save=1`} className="btn-line">Download</a>
      </div>
      <p role="status" className={`mt-4 ${state === "failed" ? "font-medium text-danger" : ""}`}>
        {state === "sent" ? `Sent to the customer by email, ${at}.` : state === "failed" ? `The email was not sent, ${at}. ${invoice.email_error}` : state === "sending" ? `The email is being sent since ${at}. If this does not change, send it again.` : "The email is not sent yet."}
      </p>
      {problem && <p role="alert" className="mt-3 rounded-lg border border-danger px-4 py-3 text-danger">{problem}</p>}
      {sent && !problem && <p role="status" className="mt-3">Sent.</p>}
      <button type="button" disabled={busy} onClick={send} className="btn-line mt-3">{busy ? "Sending…" : state === "sent" ? "Send it again" : "Send the email"}</button>
    </section>
  );
}
