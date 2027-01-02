"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import type { Compared } from "@perfume/shared/server";
import { ProductPhoto } from "@/components/product/photo";
import { Price } from "@/components/product/price";
import { canBuy, categoryLabel, GENDER, mainSize, MOST, packName, shortName, sizeLabel, whyNot } from "@/data/products";
import { compareNow } from "@/lib/actions";
import { useCompare } from "@/lib/compare";

/** The details in words. A row that is empty for every perfume is not shown. */
const FACTS: [label: string, of: (c: Compared) => string][] = [
  ["Concentration", (c) => c.concentration],
  ["Fragrance family", ({ product: p }) => [p.family, p.secondFamily].filter(Boolean).join(", ")],
  ["Top notes", (c) => c.product.notes.top.join(", ")],
  ["Heart notes", (c) => c.product.notes.heart.join(", ")],
  ["Base notes", (c) => c.product.notes.base.join(", ")],
  ["Gender", (c) => c.product.categories.filter((name) => GENDER.includes(name)).map(categoryLabel).join(", ")],
  ["Longevity", (c) => c.longevity],
  ["Sillage", (c) => c.sillage],
  ["Projection", (c) => c.projection],
  ["Season", (c) => c.seasons.join(", ")],
  ["Occasion", (c) => c.occasions.join(", ")],
];

type Row = { label: string; cells: React.ReactNode[] };
const cell = "min-w-0 px-2 break-words md:px-4";
const unknown = <span className="text-muted-foreground"><span aria-hidden>–</span><span className="sr-only">Not known</span></span>;

export function CompareView() {
  const { items, notice, ready, remove, clear, pickSize, sync } = useCompare();
  const [found, setFound] = useState<Compared[]>([]);
  const [failed, setFailed] = useState(false);
  const [round, setRound] = useState(0);
  const names = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const slugs = items.map((i) => i.slug).sort().join(" ");

  useEffect(() => {
    if (!slugs) return;
    let current = true;
    const asked = slugs.split(" ");
    compareNow(asked).then(
      (answer) => {
        if (!current) return;
        setFailed(false);
        setFound(answer);
        sync(answer.map((c) => c.product), asked);
      },
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [slugs, round, sync]);

  const shown = items.flatMap((i) => found.filter((c) => c.product.slug === i.slug).map((c) => ({ ...c, size: c.product.sizes.find((s) => sizeLabel(s) === i.size) ?? mainSize(c.product) })));
  const loading = !ready || (!failed && shown.length < items.length);
  const message = <p role="status" className="type-body mb-8 max-w-2xl rounded-2xl bg-blush p-5 empty:hidden">{notice}</p>;

  if (loading && !shown.length)
    return <div role="status" aria-label="Loading your comparison" className="h-96 animate-pulse rounded-2xl bg-blush" />;
  if (failed && !shown.length)
    return (
      <div role="alert">
        <p className="text-muted-foreground">Your comparison could not be loaded just now.</p>
        <button type="button" onClick={() => { setFailed(false); setRound(round + 1); }} className="btn btn-solid mt-6">Try again</button>
      </div>
    );
  if (!shown.length)
    return (
      <>
        {message}
        <p className="max-w-md text-muted-foreground">Nothing to compare yet. Choose “Compare” under a perfume, up to {MOST} of them.</p>
        <Link href="/shop" className="btn btn-solid mt-8">Browse perfumes</Link>
      </>
    );

  const rows: Row[] = [
    { label: "Picture", cells: shown.map(({ product: p, size }) => <Link key={p.slug} href={`/product/${p.slug}`} tabIndex={-1}><ProductPhoto product={{ ...p, image: size?.image || p.image }} sizes="(min-width: 768px) 20vw, 45vw" className="aspect-square w-full rounded-2xl" /></Link>) },
    { label: "Brand", cells: shown.map((c) => c.product.brand) },
    { label: "Country of origin", cells: shown.map((c) => c.origin) },
    {
      label: "Price",
      cells: shown.map(({ product: p, size }) => size ? (
        <>
          <Price price={size.price} was={size.was} />
          {size.units > 1 && <span className="type-small block text-primary">for the {packName(p, size)}</span>}
          {!canBuy(size) && <span className="type-small block text-muted-foreground">{whyNot(size)}</span>}
        </>
      ) : "Not for sale just now"),
    },
    {
      label: "Bottle size",
      cells: shown.map(({ product: p, size }) => !size ? "" : p.sizes.length === 1 ? sizeLabel(size) : (
        <select value={sizeLabel(size)} onChange={(e) => pickSize(p.slug, e.target.value)} aria-label={`Size of ${p.name}`} className="chip w-full max-w-44 bg-background !px-3 normal-case">
          {p.sizes.map((s) => <option key={sizeLabel(s)} value={sizeLabel(s)}>{sizeLabel(s)}</option>)}
        </select>
      )),
    },
    ...FACTS.map(([label, of]) => ({ label, cells: shown.map(of) })),
  ].filter((r) => r.cells.some(Boolean));

  // The names stay at the top of the window, so they cannot be inside the part that scrolls sideways. The two move together.
  const follow = (from: HTMLDivElement, to: HTMLDivElement | null) => {
    if (to && to.scrollLeft !== from.scrollLeft) to.scrollLeft = from.scrollLeft;
  };
  const columns = { "--n": shown.length } as React.CSSProperties;
  const grid = "grid w-max grid-cols-[repeat(var(--n),max(9.5rem,calc((100vw-2.5rem)/var(--n))))] md:w-auto md:min-w-[calc(10.5rem+var(--n)*11rem)] md:grid-cols-[10.5rem_repeat(var(--n),minmax(11rem,22rem))]";

  return (
    <>
      {message}
      {failed && <p role="alert" className="type-small mb-6">Not everything could be loaded just now. Please reload the page.</p>}
      <div className="mb-6 flex flex-wrap items-center gap-5">
        {items.length < MOST && <Link href="/shop" className="btn btn-line">Add a perfume</Link>}
        <button type="button" onClick={clear} className="link type-label cursor-pointer text-muted-foreground">Clear all</button>
      </div>
      <div role="table" aria-label="Comparison" style={columns} className={loading ? "opacity-60" : ""}>
        <div role="rowgroup" ref={names} onScroll={(e) => follow(e.currentTarget, body.current)} className="sticky top-18 z-20 overflow-x-auto border-b bg-background [scrollbar-width:none]">
          <div role="row" className={`${grid} py-3`}>
            <span role="columnheader" className="hidden md:block"><span className="sr-only">Detail</span></span>
            {shown.map(({ product: p }) => (
              <div key={p.slug} role="columnheader" className={`${cell} flex items-start justify-between gap-1`}>
                <Link href={`/product/${p.slug}`} className="type-h3 line-clamp-3 !text-lg md:!text-xl"><span className="link">{shortName(p)}</span></Link>
                <button type="button" onClick={() => remove(p.slug)} aria-label={`Remove ${p.name}`} className="icon-btn -mt-1 -mr-2 !size-9"><X className="size-4" /></button>
              </div>
            ))}
          </div>
        </div>
        <div role="rowgroup" ref={body} tabIndex={0} aria-label="Details of the perfumes" onScroll={(e) => follow(e.currentTarget, names.current)} className="relative overflow-x-auto">
          {rows.map(({ label, cells }) => (
            <div key={label} role="row" className={`${grid} items-start border-b py-4`}>
              {/* On a phone the word is above its row and stays at the left edge. */}
              <div role="rowheader" className="eyebrow col-span-full mb-2 md:sticky md:left-0 md:z-10 md:col-span-1 md:mb-0 md:self-stretch md:bg-background md:pt-0.5"><span className="sticky left-0 inline-block px-2 md:px-0">{label}</span></div>
              {cells.map((value, i) => <div key={shown[i].product.slug} role="cell" className={cell}>{value || unknown}</div>)}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
