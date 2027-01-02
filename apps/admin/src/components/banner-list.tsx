"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { bannerState, type BannerRow } from "@perfume/shared/site";
import { deleteBanner, turnBanner } from "@/lib/site-actions";
import { dayText } from "@/lib/period";

/** Every banner: on or off, its days, edit and delete. */
export function BannerList({ banners, today }: { banners: BannerRow[]; today: string }) {
  const [problem, setProblem] = useState("");
  const [busy, startChange] = useTransition();
  const shown = banners.filter((b) => bannerState(b, today) === "on").slice(0, 6);
  const mark = (b: BannerRow) => ({ off: "Off", ended: "On, but its last day is over", later: `On, starts ${dayText(b.starts_on ?? today)}`, on: shown.includes(b) ? `In the shop now, number ${shown.indexOf(b) + 1}` : "On, but there are six before it" })[bannerState(b, today)];
  const days = (b: BannerRow) => [b.starts_on && `from ${dayText(b.starts_on)}`, b.ends_on && `until ${dayText(b.ends_on)}`].filter(Boolean).join(" ") || "no dates";
  const run = (what: () => Promise<string | undefined>) => startChange(async () => setProblem((await what()) ?? ""));

  return (
    <>
      {problem && <p role="alert" className="mt-4 rounded-lg border border-danger px-4 py-3 text-sm text-danger">{problem}</p>}
      <ul className="card mt-6 divide-y divide-line px-5">
        {banners.map((b) => (
          <li key={b.id} className="flex flex-wrap items-center gap-3 py-4">
            <div className="min-w-48 flex-1 text-sm">
              <p className="font-medium break-words">{b.title}</p>
              <p className="text-ink-soft"><span className={shown.includes(b) ? "rounded-full bg-blush px-2 py-0.5 text-ink" : ""}>{mark(b)}</span> · {days(b)} · order {b.position}</p>
            </div>
            <button type="button" disabled={busy} onClick={() => run(() => turnBanner(String(b.id), !b.active))} aria-label={`Turn ${b.active ? "off" : "on"} ${b.title}`} className="btn-line">{b.active ? "Turn off" : "Turn on"}</button>
            <Link href={`/banners/${b.id}`} aria-label={`Edit ${b.title}`} className="btn-line">Edit</Link>
            <button type="button" disabled={busy} onClick={() => window.confirm(`Delete “${b.title}”? This cannot be undone here.`) && run(() => deleteBanner(String(b.id)))} aria-label={`Delete ${b.title}`} className="btn-line">Delete</button>
          </li>
        ))}
        {!banners.length && <li className="py-8 text-center text-sm text-ink-soft">No banners yet.</li>}
      </ul>
    </>
  );
}
