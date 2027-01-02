"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LISTS } from "@perfume/shared/lists";

const items = [["/dashboard", "Dashboard"], ["/", "Products"], ["/inventory", "Inventory"], ["/bulk", "Bulk edit"], ["/import", "Import and export"], ["/missing", "Missing information"], ["/changes", "Change history"], ["/orders", "Orders"], ["/customers", "Customers"], ["/checkout", "Checkout and delivery"], ["/business", "Business and invoices"], ["/website", "Website settings"], ["/top", "Offer bar and trust strip"], ["/home", "Home page"], ["/banners", "Banners"], ["/popup", "Popup"], ["/pages", "Information pages"], ...Object.entries(LISTS).map(([list, { title }]) => [`/lists/${list}`, title])];

export function Menu() {
  const path = usePathname();
  return (
    <nav aria-label="Panel" className="mt-3 flex flex-wrap gap-1 lg:block lg:space-y-1">
      {items.map(([href, label]) => {
        const here = href === "/" ? path === "/" || path.startsWith("/products") : path === href || path.startsWith(`${href}/`);
        return (
          <Link key={href} href={href} aria-current={here ? "page" : undefined} className={`block rounded-lg px-3 py-2 text-sm font-medium ${here ? "bg-blush" : "hover:bg-cream"}`}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
