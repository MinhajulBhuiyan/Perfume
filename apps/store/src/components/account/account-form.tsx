"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Field } from "@/components/field";
import type { Answer } from "@/lib/account-actions";

export type FormField = { key: string; label: string; type?: string; autoComplete?: string; hint?: string; check?: boolean };
type Props = {
  fields: FormField[];
  start?: Record<string, string>; // also what is sent along without a field
  action: (values: Record<string, string>) => Promise<Answer>;
  button: string;
  once?: boolean; // after it worked, only the message is left
  onDone?: () => void;
  onCancel?: () => void;
};

/** A form of an account: sends its fields, and says what is wrong or that it worked. */
export function AccountForm({ fields, start = {}, action, button, once, onDone, onCancel }: Props) {
  const [values, setValues] = useState(start);
  const [answer, setAnswer] = useState<Answer>({});
  const [busy, startSending] = useTransition();
  const message = useRef<HTMLParagraphElement>(null);
  const errors = answer.errors ?? {};
  useEffect(() => {
    if (answer.errors || (once && answer.done)) message.current?.focus();
  }, [answer, once]);
  const set = (key: string, value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    setAnswer({ errors: Object.fromEntries(Object.entries(errors).filter(([k]) => k !== key)) });
  };

  if (once && answer.done) return <p ref={message} tabIndex={-1} role="status" className="type-body rounded-2xl bg-blush p-5">{answer.done}</p>;
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (busy) return;
        startSending(async () => {
          const now = (await action(values).catch((): Answer => ({ errors: { form: "The shop did not answer. Please try again." } }))) ?? {};
          setAnswer(now);
          if (now.done) {
            // A password does not stay on the screen.
            setValues((v) => Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fields.some((f) => f.key === k && f.type === "password") ? "" : x])));
            onDone?.();
          }
        });
      }}
      className="space-y-5"
    >
      {Object.keys(errors).length > 0 && <p ref={message} tabIndex={-1} role="alert" className="type-small rounded-2xl bg-blush p-4">{errors.form ?? "Please correct the fields marked below."}</p>}
      {fields.map((f) =>
        f.check ? (
          <label key={f.key} className="flex cursor-pointer items-center gap-3">
            <input type="checkbox" checked={values[f.key] === "yes"} onChange={(e) => set(f.key, e.target.checked ? "yes" : "")} className="size-5 shrink-0 accent-primary" />
            {f.label}
          </label>
        ) : (
          <Field key={f.key} id={f.key} label={f.label} type={f.type} autoComplete={f.autoComplete} hint={f.hint} value={values[f.key] ?? ""} error={errors[f.key]} onChange={(v) => set(f.key, v)} />
        ),
      )}
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={busy} className="btn btn-solid min-w-40 disabled:cursor-default disabled:opacity-60">{busy ? "One moment…" : button}</button>
        {onCancel && <button type="button" onClick={onCancel} className="btn btn-line">Cancel</button>}
        <p role="status" className="type-small text-muted-foreground">{answer.done}</p>
      </div>
    </form>
  );
}
