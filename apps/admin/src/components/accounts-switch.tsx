"use client";

import { useState, useTransition } from "react";
import { switchAccounts } from "@/lib/order-actions";

/** Opens and closes customer accounts in the shop. */
export function AccountsSwitch({ open }: { open: boolean }) {
  const [problem, setProblem] = useState("");
  const [busy, startSwitching] = useTransition();

  const flip = () => {
    const question = open
      ? "Close customer accounts? Customers cannot log in or register any more. Their accounts and orders stay, and come back when you turn this on."
      : "Open customer accounts in the shop?\n\nThis needs the Gmail address of the shop in Supabase. Without it, customers do not get the email to confirm their account.";
    if (!window.confirm(question)) return;
    setProblem("");
    startSwitching(async () => setProblem((await switchAccounts(!open)) ?? ""));
  };

  return (
    <section aria-labelledby="accounts" className="card p-5">
      <h2 id="accounts" className="font-semibold">Customer accounts are {open ? "ON" : "OFF"}</h2>
      <p className="mt-1 text-sm text-ink-soft">{open ? "Customers can register, log in and see their orders. It can take up to a minute before every page shows a change." : "The shop shows nothing about accounts, and nobody can register or log in."}</p>
      <p className="mt-4 text-sm font-medium text-danger">Turn this on only when the Gmail address of the shop is set up in Supabase and tested.</p>
      <p className="mt-2 text-sm text-ink-soft">Customers can still order without an account.</p>
      {problem && <p role="alert" className="mt-4 rounded-lg border border-danger px-4 py-3 text-sm text-danger">{problem}</p>}
      <button type="button" disabled={busy} onClick={flip} className={`${open ? "btn" : "btn-line"} mt-4`}>{busy ? "One moment…" : open ? "Turn accounts off" : "Turn accounts on"}</button>
    </section>
  );
}
