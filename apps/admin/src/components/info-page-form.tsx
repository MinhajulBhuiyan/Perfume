"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { plainText } from "@perfume/shared/rich";
import { blanks, type Content, type Errors, type PageSlug } from "@perfume/shared/site";
import { saveInfoPage } from "@/lib/site-actions";
import { RichField } from "./rich-field";
import { SiteFieldInput } from "./site-field";
import { useUnsaved } from "./use-unsaved";

/** One information page, with Draft and Published. */
export function InfoPageForm({ slug, page }: { slug: PageSlug; page: Content }) {
  const [values, setValues] = useState(page);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, startSaving] = useTransition();
  const [uploading, setUploading] = useState(false);
  useUnsaved(JSON.stringify(values) !== JSON.stringify(page));
  const set = (key: string, value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors({});
  };
  const left = blanks(values.body ? plainText(JSON.parse(values.body)) : "");
  const text = (key: string, label: string, hint?: string) => (
    <SiteFieldInput field={{ key, label, kind: key === "title" ? "text" : "area", hint }} value={values[key]} error={errors[key]} uploading={uploading} onChange={(v) => set(key, v)} onError={() => {}} onBusy={setUploading} />
  );

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        startSaving(async () => {
          const wrong = await saveInfoPage(slug, values);
          if (!wrong) return;
          setErrors(wrong);
          window.scrollTo({ top: 0 });
        });
      }}
      className="mt-6 max-w-3xl space-y-6"
    >
      {Object.keys(errors).length > 0 && (
        <p role="alert" className="rounded-lg border border-danger px-4 py-3 text-sm text-danger">{errors.form ?? errors.published ?? "Please correct the fields marked below."}</p>
      )}
      <section aria-label="Text" className="card space-y-4 p-5">
        {text("title", "Title")}
        {slug === "contact" && <p className="text-sm text-ink-soft">The shop shows your email, phone, WhatsApp and address above this text. Change them in Website settings.</p>}
        <RichField id="page-body" label="Text" value={values.body} error={errors.body} disabled={uploading} onChange={(v) => set("body", v)} onBusy={setUploading} />
        <div aria-live="polite" className="text-sm text-ink-soft">
          {left.length > 0 && (
            <>
              <p className="font-medium text-ink">Still to fill in: {left.length}</p>
              <ul className="mt-1 list-disc pl-5">{left.map((b, i) => <li key={i}>{b}</li>)}</ul>
            </>
          )}
        </div>
        {text("meta_description", "Description in Google", "empty: made from the text")}
      </section>
      <fieldset className="card space-y-3 p-5 text-sm">
        <legend className="float-left mb-3 w-full font-semibold">Status</legend>
        {([["", "Draft", "Nobody can see it in the shop."], ["yes", "Published", "It is in the footer of the shop. All blanks between [ ] must be filled in first."]] as const).map(([value, label, about]) => (
          <label key={label} className="clear-both flex items-center gap-2">
            <input type="radio" name="published" checked={values.published === value} onChange={() => set("published", value)} className="size-5 shrink-0 accent-brown" />
            <span><span className="font-medium">{label}.</span> {about}</span>
          </label>
        ))}
      </fieldset>
      <div className="flex gap-3">
        <button type="submit" disabled={busy || uploading} className="btn">{busy ? "Saving…" : "Save page"}</button>
        <Link href="/pages" className="btn-line">Cancel</Link>
      </div>
    </form>
  );
}
