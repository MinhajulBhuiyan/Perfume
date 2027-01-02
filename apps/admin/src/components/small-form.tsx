"use client";

import { useState, useTransition } from "react";
import { saveDelivery, saveRules } from "@/lib/order-actions";

type Field = { key: string; label: string; hint?: string; check?: boolean };
const FIELDS: Record<"rules" | "delivery", Field[]> = {
  rules: [
    { key: "hold_minutes", label: "Minutes to keep the bottles for an unpaid order", hint: "then it is cancelled automatically; for new orders only" },
    { key: "max_unpaid", label: "Unpaid orders for one customer at the same time", hint: "three times as many in one day" },
    { key: "max_items", label: "Most items in one order" },
    { key: "not_delivered", label: "Postcodes you do not deliver to", hint: "the first letters. JE is Jersey, GY is Guernsey, IM is the Isle of Man, BT is Northern Ireland" },
    { key: "vat_rate", label: "VAT percentage", hint: "empty: no VAT line. The shop price stays the final price" },
  ],
  delivery: [
    { key: "name", label: "Name" },
    { key: "note", label: "Note for the customer", hint: "such as 2 to 3 working days" },
    { key: "price", label: "Price in pounds", hint: "0 is free" },
    { key: "free_over", label: "Free from this amount in pounds", hint: "empty: never free" },
    { key: "position", label: "Order", hint: "1 is first" },
    { key: "active", label: "Active", hint: "customers can choose it", check: true },
  ],
};

type Props = { what: keyof typeof FIELDS; id?: string | null; values: Record<string, string>; button: string; onDone?: () => void };

/** The checkout rules, or one delivery method. */
export function SmallForm({ what, id = null, values: start, button, onDone }: Props) {
  const [values, setValues] = useState(start);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, startSaving] = useTransition();
  const [saved, setSaved] = useState(false);
  const set = (key: string, value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors({});
    setSaved(false);
  };
  const name = (key: string) => `${what}-${id ?? "new"}-${key}`;

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        startSaving(async () => {
          const wrong = await (what === "rules" ? saveRules(values) : saveDelivery(id, values));
          setErrors(wrong ?? {});
          setSaved(!wrong);
          if (!wrong) onDone?.();
        });
      }}
      className="mt-4 space-y-4"
    >
      {errors.form && <p role="alert" className="rounded-lg border border-danger px-4 py-3 text-sm text-danger">{errors.form}</p>}
      {FIELDS[what].map((f) => {
        const hint = f.hint && <span className="font-normal text-ink-soft"> ({f.hint})</span>;
        if (f.check)
          return (
            <label key={f.key} className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={values[f.key] === "yes"} onChange={(e) => set(f.key, e.target.checked ? "yes" : "")} className="size-5 shrink-0 accent-brown" />
              <span>{f.label}{hint}</span>
            </label>
          );
        return (
          <div key={f.key}>
            <label className="block text-sm font-medium">
              {f.label}{hint}
              <input value={values[f.key]} onChange={(e) => set(f.key, e.target.value)} aria-invalid={!!errors[f.key]} aria-describedby={errors[f.key] ? name(f.key) : undefined} className="field mt-1" />
            </label>
            {errors[f.key] && <span id={name(f.key)} role="alert" className="mt-1 block text-sm font-medium text-danger">{errors[f.key]}</span>}
          </div>
        );
      })}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy} className="btn">{busy ? "Saving…" : button}</button>
        {onDone && <button type="button" onClick={onDone} className="btn-line">Cancel</button>}
        <p role="status" className="text-sm text-ink-soft">{saved ? "Saved." : ""}</p>
      </div>
    </form>
  );
}
