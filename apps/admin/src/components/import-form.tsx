"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { MAX_CSV } from "@perfume/shared/bulk";
import type { Preview } from "@perfume/shared/server";
import { checkChanges, type Sent } from "@/lib/bulk-actions";
import { ChangePreview } from "./change-preview";

/** Chooses a file, shows what it would change, and saves it. */
export function ImportForm() {
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState<{ sent: Sent; first: Preview }>();
  const [message, setMessage] = useState<{ text: string; id?: number }>();
  const [busy, start] = useTransition();

  const look = () => {
    const file = input.current?.files?.[0];
    if (!file) return setMessage({ text: "Choose a CSV file first." });
    if (file.size > MAX_CSV) return setMessage({ text: "This file is larger than 4 MB. Split it into smaller files." });
    setMessage(undefined);
    start(async () => {
      // A copy: the browser cannot read the file again when it is saved in Excel in the meantime.
      const sent: Sent = { kind: "import", file: new File([await file.arrayBuffer()], file.name, { type: "text/csv" }) };
      const first = await checkChanges(sent, 1);
      if ("problem" in first) return setMessage({ text: first.problem });
      setOpen({ sent, first });
    });
  };
  const close = () => {
    setOpen(undefined);
    if (input.current) input.current.value = ""; // so that the same file can be chosen again
  };

  return (
    <>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <input ref={input} type="file" accept=".csv,text/csv" aria-label="CSV file" disabled={busy || !!open} className="field max-w-sm py-2 text-sm" />
        <button type="button" disabled={busy || !!open} onClick={look} className="btn">{busy ? "One moment…" : "Check the file"}</button>
      </div>
      <p role="status" className={message ? `mt-4 rounded-lg px-4 py-3 text-sm ${message.id ? "bg-blush" : "border border-danger text-danger"}` : "sr-only"}>
        {message?.text} {message?.id && <Link href={`/changes/${message.id}`} className="underline">See it or undo it</Link>}
      </p>
      {open && (
        <ChangePreview
          key={open.first.mark}
          sent={open.sent}
          first={open.first}
          onClose={close}
          onSaved={(id, changes) => {
            close();
            setMessage({ text: `Saved: ${changes} ${changes === 1 ? "change" : "changes"}.`, id });
          }}
        />
      )}
    </>
  );
}
