"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { logOutAction } from "@/lib/account-actions";

const TABS = [["/account", "Orders"], ["/account/profile", "Details"], ["/account/addresses", "Addresses"]];

export function Tabs() {
  const path = usePathname();
  return (
    <nav aria-label="Your account" className="mb-10 flex flex-wrap items-center gap-2">
      {TABS.map(([href, label]) => {
        const here = path === href || (href === "/account" && path.startsWith("/account/orders/"));
        return <Link key={href} href={href} aria-current={here ? "page" : undefined} className={`chip flex items-center ${here ? "bg-blush" : ""}`}>{label}</Link>;
      })}
      <form action={logOutAction}>
        <button type="submit" className="link type-label cursor-pointer sm:ml-3 text-muted-foreground">Log out</button>
      </form>
    </nav>
  );
}
