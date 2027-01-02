import Link from "next/link";
import type { Delivery } from "@perfume/shared/orders";
import type { Site } from "@perfume/shared/site";
import { money } from "@/data/products";

/** How it can be sent and what that costs, as the owner entered it, with the pages about it. Nothing while neither is there. */
export function DeliveryBox({ methods, pages }: { methods: Delivery[] } & Pick<Site, "pages">) {
  const links = pages.filter((p) => p.slug === "delivery" || p.slug === "returns");
  if (!methods.length && !links.length) return null;
  return (
    <section aria-labelledby="delivery" className="mt-6 border p-4 md:p-5">
      <h2 id="delivery" className="font-semibold">Delivery and returns</h2>
      {methods.length > 0 && (
        <ul className="type-small mt-2 space-y-2">
          {methods.map((m) => (
            <li key={m.id} className="flex justify-between gap-4">
              <span className="min-w-0 break-words">{m.name}<span className="block text-muted-foreground">{[m.note, m.free_over !== null && m.price > 0 && `Free from ${money(m.free_over)}`].filter(Boolean).join(" · ")}</span></span>
              <span className="shrink-0 font-medium">{m.price ? money(m.price) : "Free"}</span>
            </li>
          ))}
        </ul>
      )}
      {links.length > 0 && (
        <p className="type-small mt-3 flex flex-wrap gap-x-5 gap-y-1">
          {links.map((p) => <Link key={p.slug} href={`/${p.slug}`} className="inline-flex min-h-6 items-center font-medium underline underline-offset-4">{p.title}</Link>)}
        </p>
      )}
    </section>
  );
}
