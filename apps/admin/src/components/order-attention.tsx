"use client";

import { useTransition } from "react";
import { attentionDone } from "@/lib/order-actions";

/** Something about the payment that the owner must look at. */
export function OrderAttention({ id, text }: { id: string; text: string }) {
  const [busy, start] = useTransition();
  return (
    <div role="alert" className="mt-6 rounded-lg border border-danger px-4 py-3 text-sm text-danger">
      <p className="font-medium">{text}</p>
      <button type="button" disabled={busy} onClick={() => window.confirm("Did you look at it? This message then goes away.") && start(async () => void (await attentionDone(id)))} className="mt-2 underline">I have looked at it</button>
    </div>
  );
}
