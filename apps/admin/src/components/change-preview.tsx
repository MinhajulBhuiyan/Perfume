"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { BIG_CHANGE, type Line } from "@perfume/shared/bulk";
import type { Preview } from "@perfume/shared/server";
import { checkChanges, saveChanges, type Sent } from "@/lib/bulk-actions";

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** A table of changes: what it is now and what it becomes. */
export function Lines({ lines, heads = ["Now", "New"], marks }: { lines: Line[]; heads?: [string, string]; marks?: string[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line text-ink-soft">
          <tr>
            {["Product", "What", ...heads, ...(marks ? ["Undo"] : [])].map((h) => (
              <th key={h} scope="col" className="px-3 py-2 font-medium">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={i} className="border-b border-line align-top last:border-0">
              <th scope="row" className="px-3 py-2 font-medium">{l.name || l.product}{l.size && <span className="font-normal text-ink-soft"> · {l.size}</span>}</th>
              <td className="px-3 py-2 whitespace-nowrap">{l.field}</td>
              <td className="max-w-72 px-3 py-2 break-words text-ink-soft">{l.from || "empty"}</td>
              <td className={`max-w-72 px-3 py-2 font-medium break-words ${l.big ? "text-danger" : ""}`}>{l.to || "empty"}</td>
              {marks && <td className="px-3 py-2 whitespace-nowrap">{marks[i]}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const Troubles = ({ list, total }: { list: Preview["errors"]; total: number }) => (
  <>
    <ul className="mt-2 max-h-72 space-y-1 overflow-y-auto">
      {list.map((e, i) => (
        <li key={i} className="break-words">{e.row > 0 && <b className="font-medium">Row {e.row}: </b>}{e.name && `${e.name}. `}{e.text}</li>
      ))}
    </ul>
    {total > list.length && <p className="mt-2">And {total - list.length} more.</p>}
  </>
);

type Props = { sent: Sent; first: Preview; onClose: () => void; onSaved: (id: number, changes: number) => void };

/** What will change, which rows are wrong, and the button that saves. Nothing is saved before. */
export function ChangePreview({ sent, first, onClose, onSaved }: Props) {
  const [now, setNow] = useState(first);
  const [agreed, setAgreed] = useState(false);
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);

  const show = (page: number) =>
    start(async () => {
      const next = await checkChanges(sent, page);
      if ("problem" in next) return setProblem(next.problem);
      if (next.mark !== now.mark) {
        setAgreed(false);
        setProblem("Something changed in the meantime. This is the newest preview.");
      } else setProblem("");
      setNow(next);
    });
  const save = () =>
    start(async () => {
      setProblem("");
      const saved = await saveChanges(sent, now.mark, agreed);
      if ("problem" in saved) {
        // Show what is true now, so that it can be checked and saved again.
        const next = await checkChanges(sent, 1);
        if (!("problem" in next)) setNow(next);
        setAgreed(false);
        return setProblem(saved.problem);
      }
      onSaved(saved.id, now.changes);
    });

  return (
    <section aria-labelledby="preview" className="card mt-6 p-5">
      <h2 id="preview" ref={title} tabIndex={-1} className="text-lg font-semibold outline-none">Check before saving</h2>
      <p className="mt-1 text-sm">
        {now.changes ? <>Nothing is saved yet. <b className="font-medium">{count(now.changes, "change")} in {count(now.products, "product")}</b>: {now.counts.map(([field, n]) => `${field} ${n}`).join(", ")}.</> : "Nothing would change."}
      </p>
      {now.unused.length > 0 && <p className="mt-2 text-sm text-ink-soft">These columns are not used: {now.unused.join(", ")}.</p>}
      {now.guessed && <p className="mt-2 text-sm text-danger">This file is not saved as “CSV UTF-8”. Check letters such as é and ü below before you save.</p>}

      {now.wrong > 0 && (
        <div role="group" aria-label="Mistakes" className="mt-4 rounded-lg border border-danger p-4 text-sm text-danger">
          <p className="font-medium">{count(now.wrong, sent.kind === "import" ? "row has a mistake" : "item has a mistake", sent.kind === "import" ? "rows have a mistake" : "items have a mistake")} and will not be saved{now.changes ? ". The others can be saved." : "."}</p>
          <Troubles list={now.errors} total={Math.max(now.errors.length, now.wrong)} />
        </div>
      )}
      {now.warned > 0 && (
        <div role="group" aria-label="Please check" className="mt-4 rounded-lg bg-blush p-4 text-sm">
          <p className="font-medium">Please check {count(now.warned, "stock number")}:</p>
          <Troubles list={now.warnings} total={now.warned} />
        </div>
      )}
      {now.bigs > 0 && (
        <div role="group" aria-label="Large price changes" className="mt-4 rounded-lg border border-danger p-4 text-sm">
          <p className="font-medium text-danger">{count(now.bigs, "price changes", "prices change")} by more than {BIG_CHANGE * 100}%, or {now.bigs === 1 ? "is a sale price" : "are sale prices"} that much below the normal price:</p>
          <ul className="mt-2 max-h-72 space-y-1 overflow-y-auto">
            {now.big.map((l, i) => (
              <li key={i}>{l.name}, {l.size}: {l.from} → <b className="font-medium">{l.to}</b></li>
            ))}
          </ul>
          {now.bigs > now.big.length && <p className="mt-2">And {now.bigs - now.big.length} more.</p>}
          <label className="mt-3 flex items-center gap-2 font-medium">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="size-5 accent-brown" />
            These prices are right
          </label>
        </div>
      )}

      {now.changes > 0 && (
        <div className="mt-4 max-h-[34rem] overflow-y-auto rounded-lg border border-line">
          <Lines lines={now.lines} />
        </div>
      )}
      {now.pages > 1 && (
        <div className="mt-3 flex items-center gap-3 text-sm">
          {now.page > 1 && <button type="button" disabled={busy} onClick={() => show(now.page - 1)} className="btn-line">Previous</button>}
          Part {now.page} of {now.pages}
          {now.page < now.pages && <button type="button" disabled={busy} onClick={() => show(now.page + 1)} className="btn-line">Next</button>}
        </div>
      )}

      {problem && <p role="alert" className="mt-4 rounded-lg border border-danger px-4 py-3 text-sm text-danger">{problem}</p>}
      <div className="mt-5 flex flex-wrap gap-3">
        {now.changes > 0 && <button type="button" disabled={busy || (now.bigs > 0 && !agreed)} onClick={save} className="btn">{busy ? "One moment…" : `Save ${count(now.changes, "change")}`}</button>}
        <button type="button" disabled={busy} onClick={onClose} className="btn-line">{now.changes ? "Cancel" : "Close"}</button>
      </div>
    </section>
  );
}
