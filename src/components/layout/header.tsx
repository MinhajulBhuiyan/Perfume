"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMotionValueEvent, useScroll } from "motion/react";
import { ArrowUpRight, Menu, Search, ShoppingBag, X } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { brand } from "@/config/brand";
import { families, fromPrice, money, products, searchProducts } from "@/data/products";
import { useCart } from "@/lib/cart";
import { ProductImage } from "@/components/product/bottle";
import { ThemeSwitch } from "./theme-switch";

const iconButton = "grid size-11 cursor-pointer place-items-center rounded-full transition-colors hover:bg-foreground/10";
const fullScreen =
  "top-0 left-0 flex h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-y-auto rounded-none bg-background p-0 ring-0 sm:max-w-none";

export function Header() {
  const [hidden, setHidden] = useState(false);
  const [solid, setSolid] = useState(false);
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const [query, setQuery] = useState("");
  const pathname = usePathname();
  const setCartOpen = useCart((s) => s.setOpen);
  const count = useCart((s) => s.lines.reduce((n, l) => n + l.qty, 0));
  const { scrollY } = useScroll();

  useMotionValueEvent(scrollY, "change", (y) => {
    const previous = scrollY.getPrevious() ?? 0;
    setSolid(y > 24);
    setHidden(y > 160 && y > previous);
  });

  const results = searchProducts(products, query).slice(0, 4);
  const close = () => {
    setMenu(false);
    setSearch(false);
  };

  return (
    <>
      <header
        onFocus={() => setHidden(false)}
        style={{ viewTransitionName: "site-header" }}
        className={`fixed inset-x-0 top-0 z-40 border-b transition-[translate,background-color,border-color] duration-500 ${
          hidden ? "-translate-y-full" : ""
        } ${solid || pathname !== "/" ? "bg-background/70 backdrop-blur-xl" : "border-transparent"}`}
      >
        <div className="shell grid h-18 grid-cols-[1fr_auto_1fr] items-center">
          <div className="flex items-center gap-6">
            <button type="button" className={`${iconButton} -ml-2.5`} onClick={() => setMenu(true)} aria-label="Open menu">
              <Menu className="size-5" />
            </button>
            <Link href="/shop" className="hidden text-xs tracking-[0.2em] uppercase hover:text-highlight md:block">
              Shop
            </Link>
          </div>
          <Link href="/" className="font-display text-lg tracking-[0.18em] whitespace-nowrap uppercase sm:text-xl">
            {brand.name}
          </Link>
          <div className="flex items-center justify-end">
            <ThemeSwitch className="mr-3 hidden lg:inline-flex" />
            <button type="button" className={iconButton} onClick={() => setSearch(true)} aria-label="Search">
              <Search className="size-5" />
            </button>
            <button type="button" className={`${iconButton} relative -mr-2.5`} onClick={() => setCartOpen(true)} aria-label={`Open cart, ${count} ${count === 1 ? "item" : "items"}`}>
              <ShoppingBag className="size-5" />
              {count > 0 && (
                <span className="absolute top-1 right-0.5 grid size-4.5 place-items-center rounded-full bg-primary text-[10px] text-primary-foreground">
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
            <DialogClose className={`${iconButton} -ml-2.5`} aria-label="Close menu">
              <X className="size-5" />
            </DialogClose>
          </div>
          <nav className="shell flex flex-1 flex-col justify-center gap-1 py-6">
            {[{ label: "Home", href: "/" }, { label: "All perfumes", href: "/shop" }, ...families.map((f) => ({ label: f.name, href: `/shop?family=${f.name}` }))].map(
              (item, i) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={close}
                  style={{ animationDelay: `${i * 55}ms` }}
                  className="headline group flex animate-in items-center justify-between border-b py-3 text-4xl fill-mode-both fade-in slide-in-from-bottom-4 duration-500 hover:text-highlight sm:text-6xl"
                >
                  {item.label}
                  <ArrowUpRight className="size-7 opacity-0 transition-opacity group-hover:opacity-100" />
                </Link>
              ),
            )}
          </nav>
          <div className="shell pb-8">
            <ThemeSwitch />
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={search} onOpenChange={setSearch}>
        <DialogContent showCloseButton={false} className={fullScreen}>
          <DialogTitle className="sr-only">Search perfumes</DialogTitle>
          <DialogDescription className="sr-only">Search by name, family or scent note</DialogDescription>
          <div className="shell flex items-center gap-3 border-b py-6">
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Try oud, rose or bergamot"
              aria-label="Search by name, family or note"
              className="headline w-full min-w-0 bg-transparent py-2 text-3xl outline-none placeholder:text-muted-foreground/60 sm:text-5xl"
            />
            <DialogClose className={iconButton} aria-label="Close search">
              <X className="size-5" />
            </DialogClose>
          </div>
          <div className="shell py-8">
            <p className="eyebrow mb-5" aria-live="polite">
              {query ? `${searchProducts(products, query).length} found` : "Popular now"}
            </p>
            <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {results.map((p) => (
                <li key={p.slug}>
                  <Link href={`/product/${p.slug}`} onClick={close} className="group block">
                    <span className="block bg-stage p-4">
                      <ProductImage product={p} className="aspect-[3/4] w-full transition-transform duration-500 group-hover:scale-105" />
                    </span>
                    <span className="font-display mt-3 block text-xl">{p.name}</span>
                    <span className="text-sm text-muted-foreground">From {money(fromPrice(p))}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
