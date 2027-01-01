"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { mergeTwoNotes } from "@/lib/list-actions";

type Note = { id: string; name: string; products: number };

export function MergeForm({ notes, start }: { notes: Note[]; start: string }) {
  const [wrongId, setWrong] = useState(start);
  const [correctId, setCorrect] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, startMerging] = useTransition();
  const wrong = notes.find((n) => n.id === wrongId);
  const correct = notes.find((n) => n.id === correctId);
  const products = (n: number) => `${n} ${n === 1 ? "product" : "products"}`;
  const ready = wrong && correct && wrong !== correct;

  const pick = (label: string, value: string, change: (id: string) => void, other: string) => (
    <label className="block text-sm font-medium">
      {label}
      <select
        value={value}
        onChange={(e) => {
          change(e.target.value);
          setProblem("");
        }}
        className="field mt-1"
      >
        <option value="">Choose a note</option>
        {notes.map((n) => (
          <option key={n.id} value={n.id} disabled={n.id === other}>
            {n.name} ({products(n.products)})
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready || !window.confirm(`Merge ${wrong.name} into ${correct.name}? This cannot be undone here.`)) return;
        startMerging(async () => setProblem(await mergeTwoNotes(wrong.id, correct.id)));
      }}
      className="mt-6 max-w-3xl space-y-6"
    >
      {problem && (
        <p role="alert" className="rounded-lg border border-danger px-4 py-3 text-sm text-danger">
          {problem}
        </p>
      )}
      <div className="card space-y-4 p-5">
        {pick("Wrong note (it will be removed)", wrongId, setWrong, correctId)}
        {pick("Correct note (it stays)", correctId, setCorrect, wrongId)}
        <p aria-live="polite" className="text-sm">
          {ready && `${products(wrong.products)} will change from “${wrong.name}” to “${correct.name}”. Then “${wrong.name}” is removed. Descriptions are not changed.`}
        </p>
      </div>
      <div className="flex gap-3">
        <button type="submit" disabled={busy || !ready} className="btn">
          {busy ? "Merging…" : "Merge notes"}
        </button>
        <Link href="/lists/notes" className="btn-line">
          Cancel
        </Link>
      </div>
    </form>
  );
}
