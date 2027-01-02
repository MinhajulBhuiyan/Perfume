"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useCatalog } from "@/components/catalog";
import { countOf, useCart } from "@/lib/cart";
import { useCompare } from "@/lib/compare";
import { menuLinks } from "@/lib/menu";
import { SearchBox } from "./search-box";

/** The search box, the name of the shop and the bag. It stays at the top of the window; what is above and under it does not. */
export function Header() {
  const { name, accounts, categories, gifts, onSale } = useCatalog();
  const [menu, setMenu] = useState(false);
  const setCartOpen = useCart((s) => s.setOpen);
  const count = useCart(countOf);
  const comparing = useCompare((s) => s.items.length);
  const close = () => setMenu(false);
  const compare = `Compare${comparing ? ` (${comparing})` : ""}`;
  const long = name.length > 14;

  return (
    <>
      <header className="sticky top-0 z-40 border-b bg-background md:border-b-0">
        <div className="shell grid h-(--head) grid-cols-[1fr_auto_1fr] items-center gap-3 md:gap-6">
          <button type="button" className="icon-btn -ml-2.5 md:hidden" onClick={() => setMenu(true)} aria-label="Open menu">
            <Menu className="size-6" />
          </button>
          <SearchBox className="max-w-[26rem] max-md:hidden" />
          <Link href="/" className={`text-center font-display leading-none font-semibold ${long ? "text-xl md:text-2xl" : "text-[1.875rem] md:text-[2.625rem]"}`}>
            {name}
          </Link>
          <nav aria-label="Your things" className="type-label flex items-center justify-end gap-7">
            {accounts && <Link href="/account" prefetch={false} className="link max-md:hidden">Account</Link>}
            <Link href="/compare" className="link whitespace-nowrap max-md:hidden">{compare}</Link>
            <button type="button" className="link min-h-11 cursor-pointer whitespace-nowrap" onClick={() => setCartOpen(true)} aria-label={`Bag (${count}), ${count === 1 ? "1 item" : `${count} items`}`}>
              Bag ({count})
            </button>
          </nav>
        </div>
      </header>

      <Sheet open={menu} onOpenChange={setMenu}>
        <SheetContent side="left" className="gap-0 overflow-y-auto data-[side=left]:w-[85%]">
          <SheetTitle className="type-h3 flex h-(--head) shrink-0 items-center border-b px-4">Menu</SheetTitle>
          <SheetDescription className="sr-only">Parts of the shop</SheetDescription>
          <nav aria-label="Menu" className="pb-8">
            <ul>
              {menuLinks(categories, { gifts, onSale }).map((item) => (
                <li key={item.href}>
                  <Link href={item.href} onClick={close} className={`flex min-h-13 items-center border-b px-4 font-semibold hover:bg-soft ${item.sale ? "text-sale" : ""}`}>{item.label}</Link>
                </li>
              ))}
              {accounts && <li><Link href="/account" prefetch={false} onClick={close} className="flex min-h-13 items-center border-b px-4 hover:bg-soft">Account</Link></li>}
              <li><Link href="/compare" onClick={close} className="flex min-h-13 items-center border-b px-4 hover:bg-soft">{compare}</Link></li>
            </ul>
          </nav>
        </SheetContent>
      </Sheet>
    </>
  );
}
