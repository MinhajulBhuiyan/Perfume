"use client";

import type { SiteField } from "@perfume/shared/site";
import { PhotoField } from "./photo-field";

type Props = {
  field: SiteField;
  value: string;
  now?: string; // what the shop shows while this is empty
  error?: string;
  uploading: boolean;
  onChange: (value: string) => void;
  onError: (message: string) => void;
  onBusy: (busy: boolean) => void;
};

const TYPES: Partial<Record<SiteField["kind"], string>> = { day: "date", email: "email", phone: "tel", whatsapp: "tel" };

/** One field of the website settings, the home page or a banner. */
export function SiteFieldInput({ field: f, value, now, error, uploading, onChange, onError, onBusy }: Props) {
  const hint = f.hint && <span className="font-normal text-ink-soft"> ({f.hint})</span>;
  if (f.kind === "picture") return <PhotoField kind={f.picture} label={f.label} note={hint} value={value} error={error} disabled={uploading} onChange={onChange} onError={onError} onBusy={onBusy} />;
  if (f.kind === "check")
    return (
      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" checked={value === "yes"} onChange={(e) => onChange(e.target.checked ? "yes" : "")} className="size-5 shrink-0 accent-brown" />
        <span>{f.label}{hint}</span>
      </label>
    );
  const props = {
    value,
    placeholder: now,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(e.target.value),
    "aria-invalid": !!error,
    "aria-describedby": error ? `${f.key}-error` : undefined,
  };
  return (
    <div>
      <label className="block text-sm font-medium">
        {f.label}{hint}
        {f.kind === "area" ? <textarea {...props} rows={f.rows ?? 3} className="field mt-1 py-2" /> : <input {...props} type={TYPES[f.kind] ?? "text"} className={`field mt-1 ${f.kind === "day" || f.kind === "number" ? "block max-w-48" : ""}`} />}
      </label>
      {error && <span id={`${f.key}-error`} role="alert" className="mt-1 block text-sm font-medium text-danger">{error}</span>}
    </div>
  );
}
