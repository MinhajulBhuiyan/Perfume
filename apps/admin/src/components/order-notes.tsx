"use client";

import { useState, useTransition } from "react";
import { saveNotes } from "@/lib/order-actions";
import { useUnsaved } from "./use-unsaved";

export function OrderNotes({ id, tracking, notes }: { id: string; tracking: string; notes: string }) {
  const [typed, setTyped] = useState({ tracking, notes });
  const [message, setMessage] = useState({ text: "", bad: false });
  const [busy, startSaving] = useTransition();
  const changed = typed.tracking.trim() !== tracking || typed.notes.trim() !== notes;
  useUnsaved(changed && !busy);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        startSaving(async () => {
          const problem = await saveNotes(id, typed.tracking, typed.notes);
          setMessage(problem ? { text: problem, bad: true } : { text: "Saved.", bad: false });
        });
      }}
      className="card space-y-4 p-5"
    >
      <h2 className="font-semibold">Tracking and notes</h2>
      <label className="block text-sm font-medium">
        Tracking number<span className="font-normal text-ink-soft"> (the customer sees it on the order page)</span>
        <input value={typed.tracking} onChange={(e) => setTyped({ ...typed, tracking: e.target.value })} maxLength={100} className="field mt-1" />
      </label>
      <label className="block text-sm font-medium">
        Private notes<span className="font-normal text-ink-soft"> (only you see them)</span>
        <textarea value={typed.notes} onChange={(e) => setTyped({ ...typed, notes: e.target.value })} rows={4} maxLength={5000} className="field mt-1 py-2" />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={!changed || busy} className="btn">{busy ? "Saving…" : "Save"}</button>
        <p role="status" className={`text-sm ${message.bad ? "text-danger" : "text-ink-soft"}`}>{!changed || message.bad ? message.text : ""}</p>
      </div>
    </form>
  );
}
