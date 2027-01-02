"use client";

import type { Options, ProductField, Value, Values } from "@perfume/shared/product-fields";
import { NotePicker } from "./note-picker";
import { PhotoField } from "./photo-field";
import { PhotosField } from "./photos-field";
import { RichField } from "./rich-field";

/** Beside a field that customers never see. */
const Internal = () => <span className="ml-2 inline-block rounded-full bg-cream px-2 text-xs font-normal text-ink-soft">Only in the admin</span>;

type Props = {
  field: ProductField;
  prefix?: string; // makes the ids of a size's fields their own
  values: Values;
  options: Options;
  error?: string;
  uploading: boolean;
  onChange: (key: string, value: Value | ((old: Value) => Value)) => void;
  onError: (message: string) => void;
  onBusy: (busy: boolean) => void;
};

export function ProductFieldInput({ field: f, prefix = "", values, options, error, uploading, onChange, onError, onBusy }: Props) {
  const id = `f-${prefix}${f.key}`;
  const value = values[f.key];
  const set = (v: Value) => onChange(f.key, v);
  const note = f.internal && <Internal />;
  const problem = error && (
    <span id={`${id}-error`} className="mt-1 block text-sm text-danger">
      {error}
    </span>
  );
  const describedBy = [f.hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  const hint = f.hint && (
    <span id={`${id}-hint`} className="font-normal text-ink-soft">
      {" "}
      ({f.hint})
    </span>
  );

  if (f.kind === "picture") return <PhotoField label={f.label} note={note} value={value as string} error={error} disabled={uploading} onChange={set} onError={onError} onBusy={onBusy} />;
  if (f.kind === "pictures")
    return <PhotosField label={f.label} note={note} value={value as string[]} max={f.max!} error={error} disabled={uploading} onChange={(change) => onChange(f.key, (old) => change(old as string[]))} onError={onError} onBusy={onBusy} />;

  if (f.kind === "rich") return <RichField id={id} label={f.label} value={value as string} error={error} disabled={uploading} onChange={set} onBusy={onBusy} />;

  if (f.kind === "check")
    return (
      <div className="flex flex-wrap items-center text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={value as boolean} onChange={(e) => set(e.target.checked)} className="size-5 accent-brown" />
          {f.label}
        </label>
        {note}
      </div>
    );

  if (f.kind === "many") {
    const chosen = value as string[];
    const all = options[f.from!];
    return (
      <fieldset className="text-sm">
        <legend className="mb-1 font-medium">
          {f.label}
          {hint}
          {note}
        </legend>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {all.map((o) => (
            <label key={o.id} className="flex items-center gap-2">
              <input type="checkbox" checked={chosen.includes(o.id)} onChange={(e) => set(e.target.checked ? [...chosen, o.id] : chosen.filter((x) => x !== o.id))} className="size-5 accent-brown" />
              {o.name}
            </label>
          ))}
          {!all.length && <span className="text-ink-soft">None yet. Add them in the menu first.</span>}
        </div>
        {problem}
      </fieldset>
    );
  }

  const props = {
    id,
    value: value as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => set(e.target.value),
    "aria-invalid": !!error,
    "aria-describedby": describedBy,
  };
  const choices: [string, string][] =
    f.kind === "choice"
      ? options[f.from!].filter((o) => !f.within || o.country === values[f.within]).map((o) => [o.id, o.name])
      : f.kind === "yesno"
        ? [["yes", "Yes"], ["no", "No"]]
        : (f.words ?? []).map((w) => [w, w[0].toUpperCase() + w.slice(1)]);

  return (
    <div>
      <div className="text-sm font-medium">
        <label htmlFor={id}>{f.label}</label>
        {hint}
        {note}
      </div>
      {f.kind === "notes" ? (
        <NotePicker id={id} label={f.label} value={value as string[]} notes={options.notes} max={f.max!} describedBy={describedBy} onChange={set} />
      ) : f.kind === "area" || f.kind === "lines" ? (
        <textarea {...props} rows={f.max! > 500 ? 4 : 3} className="field mt-1 py-2" />
      ) : f.kind === "choice" || f.kind === "pick" || f.kind === "yesno" ? (
        <select {...props} className="field mt-1">
          <option value="">{f.kind === "choice" ? "None" : "Not known"}</option>
          {choices.map(([v, name]) => (
            <option key={v} value={v}>
              {name}
            </option>
          ))}
        </select>
      ) : (
        <input {...props} type={f.kind === "date" ? "datetime-local" : "text"} inputMode={f.kind === "whole" ? "numeric" : f.kind === "money" ? "decimal" : undefined} className="field mt-1" />
      )}
      {problem}
    </div>
  );
}
