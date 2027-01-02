"use client";

import { useState, useTransition } from "react";
import { switchGoogle } from "@/lib/order-actions";

/** Lets search engines show the shop, or asks them not to. */
export function GoogleSwitch({ open }: { open: boolean }) {
  const [problem, setProblem] = useState("");
  const [busy, startSwitching] = useTransition();

  const flip = () => {
    const question = open
      ? "Hide the shop from Google? It can take weeks before every page is gone from Google, and weeks to come back."
      : "Show the shop on Google?\n\nGoogle can then show every perfume, its picture and its price. It can take some days or weeks before the first pages are there.";
    if (!window.confirm(question)) return;
    setProblem("");
    startSwitching(async () => setProblem((await switchGoogle(!open)) ?? ""));
  };

  return (
    <section aria-labelledby="google" className="card p-5">
      <h2 id="google" className="font-semibold">Show the shop on Google: {open ? "ON" : "OFF"}</h2>
      <p className="mt-1 text-sm text-ink-soft">{open ? "Google and other search engines may show the shop." : "Every page asks Google and other search engines not to show it. People with the address can still open the shop."}</p>
      <p className="mt-2 text-sm text-ink-soft">Accounts, checkout, orders and this panel are never shown.</p>
      {problem && <p role="alert" className="mt-4 rounded-lg border border-danger px-4 py-3 text-sm text-danger">{problem}</p>}
      <button type="button" disabled={busy} onClick={flip} className={`${open ? "btn" : "btn-line"} mt-4`}>{busy ? "One moment…" : open ? "Hide from Google" : "Show on Google"}</button>
    </section>
  );
}
