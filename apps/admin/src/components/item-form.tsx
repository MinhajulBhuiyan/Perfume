"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { listInfo, type Choices, type Errors, type Field, type ListName, type Values } from "@perfume/shared/lists";
import { saveListItem } from "@/lib/list-actions";
import { PhotoField } from "./photo-field";
import { RichField } from "./rich-field";

type Props = {
  list: ListName;
  id?: string;
  item?: Values;
  choices: Choices;
  // In a window over another form: what to do instead of going to the list.
  onSaved?: (id: string, name: string) => void;
  onCancel?: () => void;
};

/** Adds or changes one item of any list. */
export function ItemForm({ list, id, item, choices, onSaved, onCancel }: Props) {
  const { one, fields } = listInfo(list);
  const [values, setValues] = useState<Values>(() => item ?? Object.fromEntries(fields.map((f) => [f.key, f.start ?? ""])));
  const [errors, setErrors] = useState<Errors>({});
  const [busy, startSaving] = useTransition();
  const [uploading, setUploading] = useState(false);

  // Changing a field clears its old error. Another country means another city.
  const set = (key: string, value: string) => {
    setValues((v) => ({ ...v, [key]: value, ...(key === "country_id" && "city_id" in v ? { city_id: "" } : {}) }));
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== key)));
  };

  const show = (f: Field) => {
    if (f.late && !choices[f.key]) return null;
    const value = values[f.key];
    if (f.kind === "picture")
      return (
        <PhotoField
          key={f.key}
          whole
          label={f.label}
          note={f.hint && <span className="font-normal text-ink-soft"> ({f.hint})</span>}
          value={value}
          error={errors[f.key]}
          disabled={uploading}
          onChange={(link) => set(f.key, link)}
          onError={(message) => setErrors((e) => ({ ...e, [f.key]: message }))}
          onBusy={setUploading}
        />
      );

    if (f.kind === "rich")
      return (
        <RichField key={f.key} id={`${list}-${f.key}`} label={f.label} value={value} error={errors[f.key]} disabled={uploading} onChange={(text) => set(f.key, text)} onBusy={setUploading} />
      );
    if (f.kind === "check")
      return (
        <label key={f.key} className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={value === "yes"} onChange={(e) => set(f.key, e.target.checked ? "yes" : "")} className="size-5 shrink-0 accent-brown" />
          <span>
            {f.label}
            {f.hint && <span className="font-normal text-ink-soft"> ({f.hint})</span>}
          </span>
        </label>
      );

    // Only a region that is not there yet needs a continent.
    if (f.key === "continent" && list === "countries") {
      const region = values.region.trim().toLowerCase();
      if (!region || choices.region.some((r) => r.name.toLowerCase() === region)) return null;
    }
    const all = choices[f.key] ?? [];
    const options = f.key === "city_id" ? all.filter((c) => c.country === values.country_id) : all;
    const props = {
      value,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => set(f.key, e.target.value),
      "aria-invalid": !!errors[f.key],
      "aria-describedby": errors[f.key] ? `${f.key}-error` : undefined,
    };
    return (
      <div key={f.key}>
        <label className="block text-sm font-medium">
          {f.label}
          {f.hint && <span className="font-normal text-ink-soft"> ({f.hint})</span>}
          {f.kind === "area" ? (
            <textarea {...props} rows={4} className="field mt-1 py-2" />
          ) : f.kind === "choice" ? (
            <select {...props} className="field mt-1">
              <option value="">{f.required ? "Choose one" : "None"}</option>
              {options.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          ) : (
            <input {...props} list={f.suggest && `${f.key}-names`} inputMode={f.kind === "number" ? "numeric" : undefined} className="field mt-1" />
          )}
        </label>
        {f.suggest && (
          <datalist id={`${f.key}-names`}>
            {all.map((c) => (
              <option key={c.id} value={c.name} />
            ))}
          </datalist>
        )}
        {list === "brands" && f.key === "country_id" && value && (
          <p className="mt-1 text-sm text-ink-soft">Region: {all.find((c) => c.id === value)?.region}. It follows from the country.</p>
        )}
        {errors[f.key] && (
          <span id={`${f.key}-error`} className="mt-1 block text-sm font-medium text-danger">
            {errors[f.key]}
          </span>
        )}
      </div>
    );
  };

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        e.stopPropagation(); // this form can be in a window over another one
        startSaving(async () => {
          let saved = await saveListItem(list, id ?? null, values, { stay: !!onSaved });
          if (saved && "hides" in saved) {
            const { hides } = saved;
            const what = hides ? `${hides} ${hides === 1 ? "product" : "products"} will be hidden from the shop, and so will the brand's page` : "No products are hidden by this, only the brand";
            if (!window.confirm(`Make “${values.name}” inactive? ${what}. You can make it active again later.`)) return;
            saved = await saveListItem(list, id ?? null, values, { stay: !!onSaved, sure: true });
          }
          if (saved && "errors" in saved) setErrors(saved.errors);
          else if (saved && "id" in saved) onSaved?.(saved.id, values.name.trim());
        });
      }}
      className="mt-6 max-w-3xl space-y-6"
    >
      {Object.keys(errors).length > 0 && (
        <p role="alert" className="rounded-lg border border-danger px-4 py-3 text-sm text-danger">
          {errors.form ?? "Please correct the fields marked below."}
        </p>
      )}
      <div className="card space-y-4 p-5">{fields.map(show)}</div>
      <div className="flex gap-3">
        <button type="submit" disabled={busy || uploading} className="btn">
          {busy ? "Saving…" : `Save ${one}`}
        </button>
        {onCancel ? (
          <button type="button" onClick={onCancel} className="btn-line">
            Cancel
          </button>
        ) : (
          <Link href={`/lists/${list}`} className="btn-line">
            Cancel
          </Link>
        )}
      </div>
    </form>
  );
}
