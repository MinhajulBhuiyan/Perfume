"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Menu, Search, ShoppingBag, User, X } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { categoryLabel, mainSize, packName, shortName, type Product } from "@/data/products";
import { useCatalog } from "@/components/catalog";
import type { Suggestion } from "@perfume/shared/server";
import { searchShop } from "@/lib/actions";
import { countOf, useCart } from "@/lib/cart";
import { ProductPhoto } from "@/components/product/photo";
import { Price } from "@/components/product/price";

const fullScreen =
  "top-0 left-0 flex h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-y-auto rounded-none bg-background p-0 ring-0 sm:max-w-none";

export function Header() {
  const { name, accounts, categories } = useCatalog();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const [query, setQuery] = useState("");
  const setCartOpen = useCart((s) => s.setOpen);
  const count = useCart(countOf);
  const [found, setFound] = useState<{ query: string; products: Product[]; total: number; suggestions: Suggestion[]; failed?: boolean }>({ query: "", products: [], total: 0, suggestions: [] });
  const results = found.products;
  // Ask the database shortly after the customer stops typing.
  useEffect(() => {
    if (!search) return;
    let current = true;
    const timer = setTimeout(() => {
      searchShop(query)
        .then((r) => current && setFound({ query, ...r }))
        .catch(() => current && setFound({ query, products: [], total: 0, suggestions: [], failed: true }));
    }, query ? 250 : 0);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [search, query]);
  const close = () => {
    setMenu(false);
    setSearch(false);
  };

  return (
    <>
      <header style={{ viewTransitionName: "site-header" }} className="fixed inset-x-0 top-0 z-40 border-b bg-background">
        <div className="shell grid h-18 grid-cols-[1fr_auto_1fr] items-center">
          <div className="flex items-center gap-6">
            <button type="button" className={`icon-btn -ml-2.5`} onClick={() => setMenu(true)} aria-label="Open menu">
              <Menu className="size-5" />
            </button>
            <Link href="/shop" className="link type-label hidden md:block">
              Shop
            </Link>
            <Link href="/brands" className="link type-label hidden md:block">
              Brands
            </Link>
          </div>
          <Link href="/" className={`type-h3 ${name.length > 14 ? "text-center max-sm:!text-lg max-sm:!leading-tight sm:whitespace-nowrap" : "whitespace-nowrap"}`}>
            {name}
          </Link>
          <div className="flex items-center justify-end">
            <button type="button" className="icon-btn" onClick={() => setSearch(true)} aria-label="Search">
              <Search className="size-5" />
            </button>
            {/* On the smallest phones three icons push the name aside; there it is only in the menu. */}
            {accounts && (
              <Link href="/account" prefetch={false} className="icon-btn max-[374px]:hidden" aria-label="Your account">
                <User className="size-5" />
              </Link>
            )}
            <button type="button" className={`icon-btn relative -mr-2.5`} onClick={() => setCartOpen(true)} aria-label={`Open cart, ${count} ${count === 1 ? "item" : "items"}`}>
              <ShoppingBag className="size-5" />
              {count > 0 && (
                <span className="absolute top-1 right-0.5 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground type-label !tracking-normal !leading-none">
                  {count}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <Dialog open={menu} onOpenChange={setMenu}>
        <DialogContent showCloseButton={false} className={fullScreen}>
          <DialogTitle className="sr-only">Menu</DialogTitle>
          <DialogDescription className="sr-only">Browse the collection</DialogDescription>
          <div className="shell flex h-18 shrink-0 items-center">
            <DialogClose className={`icon-btn -ml-2.5`} aria-label="Close menu">
              <X className="size-5" />
            </DialogClose>
          </div>
          <nav className="shell flex flex-1 flex-col justify-center gap-1 py-6">
            {[{ label: "Home", href: "/" }, { label: "All perfumes", href: "/shop" }, { label: "Brands", href: "/brands" }, ...categories.map((c) => ({ label: categoryLabel(c), href: `/shop?category=${encodeURIComponent(c)}` })), ...(accounts ? [{ label: "Account", href: "/account" }] : [])].map(
              (item, i) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={close}
                  style={{ animationDelay: `${i * 55}ms` }}
                  className="type-h1 group flex animate-in items-center justify-between border-b py-2 fill-mode-both fade-in slide-in-from-bottom-4 duration-500 hover:text-primary sm:py-3"
                >
                  <span className="link">{item.label}</span>
                  <ArrowUpRight className="size-7 opacity-0 transition-opacity group-hover:opacity-100" />
                </Link>
              ),
            )}
          </nav>
        </DialogContent>
      </Dialog>

      <Dialog open={search} onOpenChange={setSearch}>
        <DialogContent showCloseButton={false} className={fullScreen}>
          <DialogTitle className="sr-only">Search perfumes</DialogTitle>
          <DialogDescription className="sr-only">Search by name, brand, place, family or note</DialogDescription>
          <div className="shell flex items-center gap-3 border-b py-4 sm:py-6">
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Try a name, brand or note"
              aria-label="Search by name, brand or note"
              className="field w-full min-w-0 max-sm:px-3.5"
            />
            <DialogClose className="icon-btn max-sm:-mr-2.5" aria-label="Close search">
              <X className="size-5" />
            </DialogClose>
          </div>
          <div className="shell py-8">
            {query && found.suggestions.length > 0 && (
              <ul aria-label="Suggestions" className="mb-8 flex flex-wrap gap-2">
                {found.suggestions.map((s) => (
                  <li key={`${s.kind}-${s.name}`}>
                    <Link href={s.kind === "brand" ? `/brands/${s.slug}` : `/shop?${s.kind}=${encodeURIComponent(s.name)}`} onClick={close} className="chip flex !min-h-10 items-center gap-2">
                      {s.name} <span className="font-normal tracking-normal text-muted-foreground normal-case">{s.kind} · {s.count}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <p className="eyebrow mb-5" aria-live="polite">
              {found.query !== query ? "Searching…" : found.failed ? "Please try again" : query ? `${found.total} found` : "New arrivals"}
            </p>
            <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {results.map((p) => {
                const size = mainSize(p);
                return <li key={p.slug}>
                  <Link href={`/product/${p.slug}`} onClick={close} className="group block">
                    <ProductPhoto product={p} sizes="(min-width: 1024px) 25vw, 50vw" className="aspect-square overflow-hidden rounded-2xl" imageClassName="group-hover:scale-[1.04]" />
                    <span className="type-h3 mt-3 block !text-xl">{shortName(p)}</span>
                    <span className="type-small text-muted-foreground">{p.brand}{size && <> · <Price price={size.price} was={size.was} />{size.units > 1 && ` for the ${packName(p, size)}`}</>}</span>
                  </Link>
                </li>;
              })}
            </ul>
            {query && found.query === query && !found.failed && (
              <Link href={`/shop?q=${encodeURIComponent(query)}`} onClick={close} className="btn btn-line mt-8">
                {found.total ? `See all ${found.total}` : "Help me find it"}
              </Link>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
