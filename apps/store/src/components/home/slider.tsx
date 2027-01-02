"use client";

import { useEffect, useRef, useState } from "react";
import type { Banner } from "@perfume/shared/site";
import { SiteLink } from "@/components/site-link";

/** The banners at the top of the home page. They never move by themselves: a customer swipes, or presses a dash. */
export function Slider({ banners }: { banners: Banner[] }) {
  const row = useRef<HTMLUListElement>(null);
  const [current, setCurrent] = useState(0);
  const pressed = useRef(false);
  const go = (i: number) => {
    pressed.current = true;
    setCurrent(i);
    row.current?.scrollTo({ left: row.current.clientWidth * i, behavior: "instant" });
  };
  // The dash that was pressed went out of sight with its banner: go on from the same dash of the new one.
  useEffect(() => {
    if (!pressed.current) return;
    pressed.current = false;
    row.current?.children[current]?.querySelector<HTMLElement>("[aria-current]")?.focus({ preventScroll: true });
  }, [current]);

  return (
    <section aria-label="Banners" className="shell">
      <ul
        ref={row}
        onScroll={({ currentTarget: el }) => setCurrent(Math.round(el.scrollLeft / el.clientWidth))}
        className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none]"
      >
        {banners.map((b, i) => (
          <li key={i} inert={i !== current} aria-label={banners.length > 1 ? `Banner ${i + 1} of ${banners.length}` : undefined} className="flex w-full shrink-0 snap-start flex-col-reverse justify-end bg-soft md:min-h-[26.25rem] md:flex-row">
            <div className={`flex flex-col items-start justify-center px-5 py-8 md:px-14 md:py-10 ${b.image_wide ? "md:w-[54.7%]" : "w-full"}`}>
              {b.label && <p className="eyebrow mb-3 !text-[0.8125rem]">{b.label}</p>}
              <h2 className="type-hero max-w-full break-words">{b.title}</h2>
              {b.text && <p className="mt-3 max-w-xl whitespace-pre-line text-muted-foreground">{b.text}</p>}
              {b.link && <SiteLink href={b.link} className="btn btn-solid mt-5 !px-8">{b.button}</SiteLink>}
              {banners.length > 1 && (
                <div className="mt-4 flex gap-2">
                  {banners.map((_, n) => (
                    <button key={n} type="button" aria-label={`Show banner ${n + 1} of ${banners.length}`} aria-current={n === i || undefined} onClick={() => go(n)} className="group/dash flex h-8 w-8 cursor-pointer items-center">
                      <span className="h-[3px] w-full bg-foreground/25 group-hover/dash:bg-foreground group-aria-[current]/dash:bg-foreground" />
                    </button>
                  ))}
                </div>
              )}
            </div>
            {b.image_wide && (
              <picture className="relative block aspect-[4/3] md:aspect-auto md:flex-1">
                <source media="(min-width: 768px)" srcSet={b.image_wide} />
                <img src={b.image_tall || b.image_wide} alt={b.image_alt} loading={i ? "lazy" : "eager"} fetchPriority={i ? undefined : "high"} className="absolute inset-0 size-full object-cover" />
              </picture>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
