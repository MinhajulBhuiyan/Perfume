"use client";

import { useEffect, useRef, useState } from "react";
import Form from "next/form";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search } from "lucide-react";
import type { Suggestion } from "@perfume/shared/server";
import { mainSize, packName, shortName, type Product } from "@/data/products";
import { ProductPhoto } from "@/components/product/photo";
import { Price } from "@/components/product/price";
import { searchShop } from "@/lib/actions";

type Found = { query: string; products: Product[]; total: number; suggestions: Suggestion[]; failed?: boolean };
const NOTHING: Found = { query: "", products: [], total: 0, suggestions: [] };

/** The search box of the header. What it finds opens under it while the customer types; Enter goes to the full list. */
export function SearchBox({ className = "" }: { className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [found, setFound] = useState<Found>(NOTHING);
  const asked = query.trim();

  // Another page: the box closes. Going from one search to the next stays on the same page, so the links close it too.
  const path = usePathname();
  const [seen, setSeen] = useState(path);
  if (path !== seen) {
    setSeen(path);
    setOpen(false);
  }

  // Ask the database shortly after the customer stops typing.
  useEffect(() => {
    if (!open || !asked) return;
    let current = true;
    const timer = setTimeout(() => {
      searchShop(asked)
        .then((r) => current && setFound({ query: asked, ...r }))
        .catch(() => current && setFound({ ...NOTHING, query: asked, failed: true }));
    }, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [open, asked]);

  // A click or the Tab key outside of it closes it.
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("focusin", away);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("focusin", away);
    };
  }, [open]);

  const close = () => setOpen(false);
  const ready = found.query === asked;
  return (
    <div ref={box} className={`relative ${className}`} onKeyDown={(e) => e.key === "Escape" && close()}>
      <Form
        action="/shop"
        role="search"
        onSubmit={(e) => {
          if (!asked) return e.preventDefault();
          close();
          (document.activeElement as HTMLElement | null)?.blur(); // the keyboard of a phone goes away
        }}
        className="flex h-11 items-center border border-border bg-background focus-within:border-foreground"
      >
        <input
          name="q"
          value={query}
          maxLength={80}
          autoComplete="off"
          enterKeyHint="search"
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder="Search perfume, brand or note"
          aria-label="Search perfume, brand or note"
          className="h-full min-w-0 flex-1 bg-transparent pl-4 text-base outline-none placeholder:text-muted-foreground md:text-sm"
        />
        <button type="submit" aria-label="Search" className="grid h-full w-11 shrink-0 cursor-pointer place-items-center">
          <Search className="size-4.5" />
        </button>
      </Form>

      {open && asked && (
        <section aria-label="Search results" className="absolute top-full left-0 z-10 max-h-[min(36rem,70dvh)] w-full overflow-y-auto border border-t-0 bg-background md:w-[max(100%,28rem)]">
          <p className="type-small px-4 pt-3 text-muted-foreground" aria-live="polite">
            {!ready ? "Searching…" : found.failed ? "Please try again." : found.total ? `${found.total} found` : "Nothing found."}
          </p>
          {ready && (
            <>
              {found.suggestions.length > 0 && (
                <ul aria-label="Suggestions" className="type-small border-b py-2">
                  {found.suggestions.map((s) => (
                    <li key={`${s.kind}-${s.name}`} className="max-md:nth-[n+4]:hidden">
                      <Link href={s.kind === "brand" ? `/brands/${s.slug}` : `/shop?${s.kind}=${encodeURIComponent(s.name)}`} onClick={close} className="flex min-h-10 items-center justify-between gap-4 px-4 hover:bg-soft">
                        <span className="font-medium">{s.name}</span>
                        <span className="text-muted-foreground">{s.kind} · {s.count}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <ul aria-label="Perfumes">
                {found.products.map((p) => {
                  const size = mainSize(p);
                  return (
                    <li key={p.slug}>
                      <Link href={`/product/${p.slug}`} onClick={close} className="flex items-center gap-4 px-4 py-2 hover:bg-soft">
                        <ProductPhoto product={p} sizes="56px" className="size-14 shrink-0" />
                        <span className="type-small min-w-0 flex-1">
                          <span className="line-clamp-2 font-semibold">{shortName(p)}</span>
                          <span className="text-muted-foreground">{p.brand}{size && size.units > 1 && ` · ${packName(p, size)}`}</span>
                        </span>
                        {size && <span className="type-small shrink-0 text-right font-semibold"><Price price={size.price} was={size.was} /></span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
              {!found.failed && (
                <div className="p-4">
                  <Link href={`/shop?q=${encodeURIComponent(asked)}`} onClick={close} className="btn btn-line w-full">
                    {found.total ? `See all ${found.total}` : "Help me find it"}
                  </Link>
                </div>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}
