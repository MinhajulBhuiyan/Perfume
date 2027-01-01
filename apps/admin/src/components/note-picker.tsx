"use client";

import { useState } from "react";
import type { Option } from "@perfume/shared/product-fields";

const SHOWN = 10;
const small = "min-h-8 rounded-full px-2 hover:bg-blush";

/** Notes of one layer, in order. They can only come from the Notes list. */
export function NotePicker({ id, label, value, notes, max, describedBy, onChange }: { id: string; label: string; value: string[]; notes: Option[]; max: number; describedBy?: string; onChange: (names: string[]) => void }) {
  const [search, setSearch] = useState("");
  const words = search.trim().toLowerCase();
  const fits = words ? notes.filter((n) => n.name.toLowerCase().includes(words) && !value.includes(n.name)) : [];
  // The ones that start with the search come first.
  const found = fits.sort((a, b) => Number(b.name.toLowerCase().startsWith(words)) - Number(a.name.toLowerCase().startsWith(words))).slice(0, SHOWN);
  const full = value.length >= max;
  const add = (name: string) => {
    onChange([...value, name]);
    setSearch("");
  };

  return (
    <div className="mt-1 space-y-2">
      {value.length > 0 && (
        <ul aria-label={`Chosen ${label.toLowerCase()}`} className="flex flex-wrap gap-2">
          {value.map((name, i) => (
            <li key={name} className="flex items-center rounded-full border border-line bg-cream pl-3 text-sm">
              {name}
              {i > 0 && (
                <button type="button" aria-label={`Move ${name} earlier`} onClick={() => onChange(value.toSpliced(i - 1, 2, name, value[i - 1]))} className={small}>
                  ←
                </button>
              )}
              <button type="button" aria-label={`Remove ${name}`} onClick={() => onChange(value.filter((n) => n !== name))} className={small}>
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        id={id}
        value={search}
        disabled={full}
        onChange={(e) => setSearch(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault(); // Enter adds the first note, it does not save the form
          if (found[0]) add(found[0].name);
        }}
        placeholder={full ? `At most ${max} notes` : "Search a note to add"}
        aria-describedby={describedBy}
        autoComplete="off"
        className="field"
      />
      {words && (
        <div aria-live="polite" className="flex flex-wrap gap-2 text-sm">
          {found.map((n) => (
            <button key={n.id} type="button" onClick={() => add(n.name)} className="min-h-9 rounded-full border border-brown px-3 text-brown hover:bg-blush hover:text-ink">
              {n.name}
            </button>
          ))}
          {fits.length > SHOWN && <span className="self-center text-ink-soft">{fits.length - SHOWN} more: type more letters</span>}
          {!fits.length && <span className="text-ink-soft">Not in the list, or already chosen. Add new notes under Notes in the menu.</span>}
        </div>
      )}
    </div>
  );
}
