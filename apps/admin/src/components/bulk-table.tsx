"use client";

import { useState, useTransition } from "react";
import Form from "next/form";
import Image from "next/image";
import Link from "next/link";
import { sizeLabel } from "@perfume/shared";
import { BULK, NO_SALE, SET_FIELDS, type BulkField, type BulkRow, type Edit, type Lists } from "@perfume/shared/bulk";
import type { Preview } from "@perfume/shared/server";
import { checkChanges, type Sent } from "@/lib/bulk-actions";
import { BulkSelects, type Chosen } from "./bulk-filters";
import { ChangePreview } from "./change-preview";
import { useUnsaved } from "./use-unsaved";

const NUMBERS = ["price", "sale_price", "stock", "low_stock_limit"] as const;
type NumberField = (typeof NUMBERS)[number];
const isMoney = (f: string) => f === "price" || f === "sale_price";
const shown = (row: BulkRow, f: NumberField) => (row[f] === null ? "" : isMoney(f) ? row[f].toFixed(2) : String(row[f]));

type Props = { rows: BulkRow[]; total: number; filters: Chosen; lists: Lists; children: React.ReactNode };

/** Many sizes at once. Numbers are typed in their own row; a detail can be given to every ticked row. children: the page numbers. */
export function BulkTable({ rows, total, filters, lists, children }: Props) {
  const [typed, setTyped] = useState<Record<string, Partial<Record<NumberField, string>>>>({});
  const [visible, setVisible] = useState<Record<string, boolean>>({});
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [everything, setEverything] = useState(false); // all that was found, also on the other pages
  const [field, setField] = useState<BulkField>(SET_FIELDS[0]);
  const [value, setValue] = useState("");
  const [open, setOpen] = useState<{ sent: Sent; first: Preview }>();
  const [message, setMessage] = useState<{ text: string; id?: number }>();
  const [busy, start] = useTransition();

  const edits: Edit[] = rows.flatMap((r) => {
    const values = Object.fromEntries(NUMBERS.filter((f) => typed[r.id]?.[f] !== undefined && typed[r.id][f]!.trim() !== shown(r, f)).map((f) => [f, typed[r.id][f]!]));
    return Object.keys(values).length ? [{ row: 0, product: r.product_id, size: String(r.id), values }] : [];
  });
  const firstOf = rows.filter((r, i) => rows.findIndex((o) => o.product_id === r.product_id) === i);
  for (const r of firstOf) if ((visible[r.product_id] ?? r.visible) !== r.visible) edits.push({ row: 0, product: r.product_id, size: null, values: { visible: visible[r.product_id] ? "yes" : "no" } });
  const cells = edits.reduce((n, e) => n + Object.keys(e.values).length, 0);
  useUnsaved(cells > 0);

  const allHere = rows.length > 0 && rows.every((r) => ticked.has(String(r.id)));
  const chosen = everything ? total : ticked.size;
  const info = BULK[field];
  const choices = field === "visible" ? ["yes", "no"] : "list" in info ? lists[info.list].map((x) => x.name) : undefined;

  const look = (sent: Sent) =>
    start(async () => {
      setMessage(undefined);
      const first = await checkChanges(sent, 1);
      if ("problem" in first) return setMessage({ text: first.problem });
      setOpen({ sent, first });
    });
  const tick = (ids: string[], on: boolean) => {
    setEverything(false);
    setTicked((old) => new Set(on ? [...old, ...ids] : [...old].filter((id) => !ids.includes(id))));
  };
  const saved = (id: number, changes: number) => {
    if (open?.sent.kind === "bulk") {
      setTyped({});
      setVisible({});
    } else {
      setTicked(new Set());
      setEverything(false);
      setValue("");
    }
    setOpen(undefined);
    setMessage({ text: `Saved: ${changes} ${changes === 1 ? "change" : "changes"}.`, id });
  };

  const checkButton = cells > 0 && !open && (
    <button type="button" disabled={busy} onClick={() => look({ kind: "bulk", edits })} className="btn">
      {busy ? "One moment…" : `Check ${cells} ${cells === 1 ? "change" : "changes"}`}
    </button>
  );

  return (
    <>
      <Form
        action="/bulk"
        onSubmit={(e) => {
          if (!cells || window.confirm("You have changes that are not saved. Leave without saving?")) return;
          e.preventDefault();
          e.currentTarget.reset();
        }}
        className="mt-6 flex flex-wrap gap-3"
      >
        <input name="q" defaultValue={filters.q} placeholder="Search name or SKU" aria-label="Search" className="field max-w-xs" />
        <BulkSelects filters={filters} lists={lists} onChange={(e) => e.currentTarget.form?.requestSubmit()} />
        <button type="submit" className="btn-line">Search</button>
        <p className="self-center text-sm text-ink-soft" aria-live="polite">{total} {total === 1 ? "size" : "sizes"}</p>
      </Form>

      <p role="status" className={message ? `mt-4 rounded-lg px-4 py-3 text-sm ${message.id ? "bg-blush" : "border border-danger text-danger"}` : "sr-only"}>
        {message?.text} {message?.id && <Link href={`/changes/${message.id}`} className="underline">See it or undo it</Link>}
      </p>

      {open ? <ChangePreview key={open.first.mark} sent={open.sent} first={open.first} onClose={() => setOpen(undefined)} onSaved={saved} /> : (
        <fieldset disabled={busy} className="card mt-4 flex flex-wrap items-center gap-3 p-4 text-sm">
          <legend className="sr-only">Give one detail to all ticked rows</legend>
          <span>{chosen ? `${chosen} ticked:` : "Tick rows below, then give them all:"}</span>
          <select value={field} onChange={(e) => { setField(e.target.value as BulkField); setValue(""); }} aria-label="Detail" className="field w-auto">
            {SET_FIELDS.map((f) => <option key={f} value={f}>{BULK[f].label}</option>)}
          </select>
          {choices ? (
            <select value={value} onChange={(e) => setValue(e.target.value)} aria-label={`New ${info.label.toLowerCase()}`} className="field w-auto max-w-full">
              <option value="">Choose…</option>
              {choices.map((c) => <option key={c}>{c}</option>)}
            </select>
          ) : (
            <input value={value} onChange={(e) => setValue(e.target.value)} inputMode={field === "sale_price" ? "text" : "numeric"} placeholder={field === "sale_price" ? `amount or ${NO_SALE}` : undefined} aria-label={`New ${info.label.toLowerCase()}`} className={field === "sale_price" ? "field w-44" : "field w-28"} />
          )}
          <button type="button" disabled={!chosen || !value.trim()} onClick={() => look({ kind: "set", field, value, ...(everything ? { filters } : { sizes: [...ticked] }) })} className="btn-line">Check</button>
          {allHere && total > rows.length && !everything && <button type="button" onClick={() => setEverything(true)} className="underline">Choose all {total} that were found</button>}
        </fieldset>
      )}

      <fieldset disabled={busy || !!open} className="contents">
        <legend className="sr-only">Sizes</legend>
        {checkButton && <div className="mt-4">{checkButton}</div>}
        <div className="card mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-ink-soft">
              <tr>
                <th scope="col" className="px-3 py-3"><input type="checkbox" checked={allHere} onChange={(e) => tick(rows.map((r) => String(r.id)), e.target.checked)} aria-label="Tick every row on this page" className="size-5 accent-brown" /></th>
                {["Photo", "Name", "Brand", "Size", "Price (£)", "Sale price (£)", "Stock", "Low-stock level", "Visible"].map((h) => <th key={h} scope="col" className="px-3 py-3 font-medium whitespace-nowrap">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const id = String(r.id);
                const label = `${r.name}, ${sizeLabel(r)}`;
                return (
                  <tr key={id} className="border-b border-line last:border-0">
                    <td className="px-3 py-2"><input type="checkbox" checked={everything || ticked.has(id)} onChange={(e) => tick([id], e.target.checked)} aria-label={`Tick ${label}`} className="size-5 accent-brown" /></td>
                    <td className="px-3 py-2">{r.image && <Image src={r.image} alt="" width={44} height={56} unoptimized className="h-14 w-11 rounded-lg bg-blush object-cover" />}</td>
                    <th scope="row" className="min-w-40 px-3 py-2 font-medium"><Link href={`/products/${r.product_id}`} className="hover:underline">{r.name}</Link></th>
                    <td className="px-3 py-2">{r.brand}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{sizeLabel(r)}{r.reserved > 0 && <span className="block text-ink-soft">{r.reserved} reserved</span>}</td>
                    {NUMBERS.map((f) => {
                      const now = typed[id]?.[f] ?? shown(r, f);
                      return (
                        <td key={f} className="px-3 py-2">
                          <input value={now} onChange={(e) => setTyped((old) => ({ ...old, [id]: { ...old[id], [f]: e.target.value } }))} inputMode={isMoney(f) ? "decimal" : "numeric"} placeholder="–" aria-label={`${BULK[f].label} of ${label}`} className={`field w-24 ${now.trim() !== shown(r, f) ? "border-2 border-brown bg-blush" : ""}`} />
                        </td>
                      );
                    })}
                    <td className="px-3 py-2"><input type="checkbox" checked={visible[r.product_id] ?? r.visible} onChange={(e) => setVisible((old) => ({ ...old, [r.product_id]: e.target.checked }))} aria-label={`${r.name} is visible in the shop`} className="size-5 accent-brown" /></td>
                  </tr>
                );
              })}
              {!rows.length && <tr><td colSpan={10} className="px-3 py-8 text-center text-ink-soft">Nothing matches.</td></tr>}
            </tbody>
          </table>
        </div>
        {checkButton && <div className="mt-4">{checkButton}</div>}
      </fieldset>
      {children}
    </>
  );
}
