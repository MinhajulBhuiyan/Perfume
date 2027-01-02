"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import type { Picked } from "@perfume/shared/server";
import { MAX_FEATURED, type Featured } from "@perfume/shared/site";
import { searchPicks } from "@/lib/site-actions";

type Props = { chosen: Featured; picks: Picked[]; collections: { id: string; name: string }[]; error?: string; onChange: (chosen: Featured) => void };
type Way = "none" | "products" | "collection";

/** What the featured row of the home page shows: nothing, chosen products in order, or a collection. */
export function FeaturedPicker({ chosen, picks, collections, error, onChange }: Props) {
  const [way, setWay] = useState<Way>(chosen.products.length ? "products" : chosen.collection ? "collection" : "none");
  const [known, setKnown] = useState(picks);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Picked[]>();
  const [problem, setProblem] = useState("");
  const [busy, startSearching] = useTransition();
  const { products } = chosen;
  const setProducts = (next: string[]) => onChange({ products: next, collection: "" });

  const choose = (next: Way) => {
    setWay(next);
    onChange({ products: [], collection: "" });
  };
  const search = () =>
    startSearching(async () => {
      const result = await searchPicks(q).catch(() => undefined);
      setProblem(result ? "" : "The products could not be read. Try again.");
      setFound(result);
    });
  const row = (p: Picked) => (
    <>
      <Image src={p.image} alt="" width={48} height={48} unoptimized className="size-12 shrink-0 rounded-lg bg-white object-contain" />
      <span className="min-w-0 flex-1 text-sm">
        <span className="block font-medium break-words">{p.name}</span>
        <span className="text-ink-soft">{p.note}</span>
      </span>
    </>
  );
  const round = "min-h-11 min-w-11 rounded-full text-sm hover:bg-blush";

  return (
    <div className="space-y-4">
      <fieldset className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <legend className="mb-1 font-medium">What the row shows</legend>
        {([["none", "Nothing (no row)"], ["products", "Products I choose"], ["collection", "A collection"]] as const).map(([value, label]) => (
          <label key={value} className="flex items-center gap-2">
            <input type="radio" name="featured-way" checked={way === value} onChange={() => choose(value)} className="size-5 accent-brown" />
            {label}
          </label>
        ))}
      </fieldset>

      {way === "collection" && (
        <label className="block text-sm font-medium">
          Collection <span className="font-normal text-ink-soft">(the {MAX_FEATURED} newest perfumes in it)</span>
          <select value={chosen.collection} onChange={(e) => onChange({ products: [], collection: e.target.value })} className="field mt-1">
            <option value="">{collections.length ? "Choose one" : "None yet. Add one under Collections first"}</option>
            {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
      )}

      {way === "products" && (
        <>
          <ol aria-label="Chosen products" className="divide-y divide-line">
            {products.map((id, i) => {
              const p = known.find((k) => k.id === id)!;
              return (
                <li key={id} className="flex flex-wrap items-center gap-3 py-2">
                  {row(p)}
                  <span className="flex">
                    <button type="button" disabled={!i} aria-label={`Move ${p.name} up`} onClick={() => setProducts(products.with(i, products[i - 1]).with(i - 1, id))} className={round}>↑</button>
                    <button type="button" disabled={i === products.length - 1} aria-label={`Move ${p.name} down`} onClick={() => setProducts(products.with(i, products[i + 1]).with(i + 1, id))} className={round}>↓</button>
                    <button type="button" aria-label={`Remove ${p.name}`} onClick={() => setProducts(products.filter((x) => x !== id))} className={round}>×</button>
                  </span>
                </li>
              );
            })}
          </ol>
          <p className="text-sm text-ink-soft">{products.length} of {MAX_FEATURED} chosen. Four or eight fill the row.</p>
          <div className="flex flex-wrap items-end gap-2">
            <label className="block min-w-48 flex-1 text-sm">
              Find a product by its name
              <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); search(); } }} className="field mt-1" />
            </label>
            <button type="button" disabled={busy || !q.trim()} onClick={search} className="btn-line">{busy ? "Searching…" : "Search"}</button>
          </div>
          {found && (
            <ul aria-label="Found products" className="divide-y divide-line rounded-lg border border-line px-3">
              {found.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2">
                  {row(p)}
                  <button
                    type="button"
                    disabled={products.includes(p.id) || products.length >= MAX_FEATURED}
                    aria-label={`Add ${p.name}`}
                    onClick={() => { setKnown((k) => [...k, p]); setProducts([...products, p.id]); }}
                    className="btn-line"
                  >
                    {products.includes(p.id) ? "Added" : "Add"}
                  </button>
                </li>
              ))}
              {!found.length && <li className="py-3 text-sm text-ink-soft">Nothing found.</li>}
            </ul>
          )}
        </>
      )}
      {(problem || error) && <p role="alert" className="text-sm font-medium text-danger">{problem || error}</p>}
    </div>
  );
}
