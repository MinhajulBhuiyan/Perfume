"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import type { Picked } from "@perfume/shared/server";
import type { Content, Errors, Featured, SiteSection } from "@perfume/shared/site";
import { FeaturedPicker } from "./featured-picker";
import { FEATURED_SECTION } from "./featured-section";
import { SiteFieldInput } from "./site-field";
import { useUnsaved } from "./use-unsaved";

type Props = {
  sections: SiteSection[];
  values: Content;
  now?: Content; // what the shop shows for an empty field
  // Gives the errors. It may also go to another page when it is saved.
  save: (values: Content, featured?: Featured) => Promise<Errors | undefined>;
  button: string;
  back?: string; // where Cancel goes
  featured?: { chosen: Featured; picks: Picked[]; collections: { id: string; name: string }[] }; // for the home page
};

const without = <T,>(all: Record<string, T>, keys: string[]) => Object.fromEntries(Object.entries(all).filter(([k]) => !keys.includes(k)));

/** Website settings, the home page or one banner. */
export function SiteForm({ sections, values: start, now = {}, save, button, back, featured }: Props) {
  const [before, setBefore] = useState(() => JSON.stringify([start, featured?.chosen]));
  const [values, setValues] = useState(start);
  const [chosen, setChosen] = useState(featured?.chosen);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, startSaving] = useTransition();
  const [uploading, setUploading] = useState(false);
  const [saved, setSaved] = useState(false);
  const typed = JSON.stringify([values, chosen]);
  useUnsaved(typed !== before);

  // Changing a field clears its old error.
  const touch = (key: string) => {
    setErrors((e) => without(e, ["form", key]));
    setSaved(false);
  };
  // An emptied field counts as not filled in, as it was at the start.
  const set = (key: string, value: string) => {
    setValues((v) => (value || key in start ? { ...v, [key]: value } : without(v, [key])));
    touch(key);
  };
  const show = (section: SiteSection) => (
    <section key={section.title} className="card space-y-4 p-5">
      <div>
        <h2 className="font-semibold">{section.title}</h2>
        {section.about && <p className="mt-1 text-sm text-ink-soft">{section.about}</p>}
      </div>
      {section.title === FEATURED_SECTION.title && featured && chosen && (
        <FeaturedPicker chosen={chosen} picks={featured.picks} collections={featured.collections} error={errors.featured} onChange={(next) => { setChosen(next); touch("featured"); }} />
      )}
      {section.fields.map((f) => (
        <SiteFieldInput
          key={f.key}
          field={f}
          value={values[f.key] ?? ""}
          now={now[f.key]}
          error={errors[f.key]}
          uploading={uploading}
          onChange={(v) => set(f.key, v)}
          onError={(m) => setErrors((e) => ({ ...e, [f.key]: m }))}
          onBusy={setUploading}
        />
      ))}
    </section>
  );

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        startSaving(async () => {
          const wrong = await save(values, chosen);
          setErrors(wrong ?? {});
          setSaved(!wrong);
          if (!wrong) setBefore(typed);
          else window.scrollTo({ top: 0 });
        });
      }}
      className="mt-6 max-w-3xl space-y-6"
    >
      {Object.keys(errors).length > 0 && (
        <p role="alert" className="rounded-lg border border-danger px-4 py-3 text-sm text-danger">{errors.form ?? "Please correct the fields marked below."}</p>
      )}
      {sections.map(show)}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy || uploading} className="btn">{busy ? "Saving…" : button}</button>
        {back && <Link href={back} className="btn-line">Cancel</Link>}
        <p role="status" className="text-sm text-ink-soft">{saved ? "Saved. The shop shows it within a minute." : ""}</p>
      </div>
    </form>
  );
}
