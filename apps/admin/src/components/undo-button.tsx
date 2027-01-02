"use client";

import { useState, useTransition } from "react";
import { undo } from "@/lib/bulk-actions";

export function UndoButton({ id, items }: { id: string; items: number }) {
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();
  const run = () => {
    if (!window.confirm(`Undo ${items} ${items === 1 ? "change" : "changes"}? The old values come back. What changed again after this, such as stock that was sold, stays as it is.`)) return;
    start(async () => {
      const done = await undo(id);
      setProblem("problem" in done ? done.problem : "");
    });
  };
  return (
    <>
      <button type="button" disabled={busy} onClick={run} className="btn-line">{busy ? "One moment…" : "Undo all of this"}</button>
      {problem && <p role="alert" className="mt-3 rounded-lg border border-danger px-4 py-3 text-sm text-danger">{problem}</p>}
    </>
  );
}
