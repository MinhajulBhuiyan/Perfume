"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Account, Address } from "@perfume/shared/accounts";
import { addUp, deliveryCost, type Delivery } from "@perfume/shared/orders";
import { Field } from "@/components/field";
import { ProductPhoto } from "@/components/product/photo";
import { money, packName, shortName, sizeLabel } from "@/data/products";
import { productsNow } from "@/lib/actions";
import { linesNow, useCart } from "@/lib/cart";
import { placeOrder } from "@/lib/checkout-actions";
import { Totals } from "./totals";

const FIELDS = [
  { key: "name", label: "Full name", autoComplete: "name" },
  { key: "email", label: "Email", autoComplete: "email", type: "email" },
  { key: "phone", label: "Phone", autoComplete: "tel", type: "tel" },
  { key: "address1", label: "House number and street", autoComplete: "address-line1" },
  { key: "address2", label: "Flat or building (optional)", autoComplete: "address-line2" },
  { key: "town", label: "Town or city", autoComplete: "address-level2" },
  { key: "county", label: "County (optional)", autoComplete: "address-level1" },
  { key: "postcode", label: "Postcode", autoComplete: "postal-code" },
] as const;
type Key = (typeof FIELDS)[number]["key"];
const EMPTY = Object.fromEntries(FIELDS.map((f) => [f.key, ""])) as Record<Key, string>;

/** A random id. crypto.randomUUID is not there on a page without https. */
const randomId = () => {
  const hex = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
};

const ADDRESS = ["address1", "address2", "town", "county", "postcode"] as const;
const sameAddress = (a: Address, v: Record<Key, string>) => ADDRESS.every((k) => a[k].toLowerCase().replace(/\s/g, "") === v[k].toLowerCase().replace(/\s/g, ""));

type Props = { methods: Delivery[]; vatRate: number | null; accounts: boolean; account?: Account };

export function CheckoutForm({ methods, vatRate, accounts, account }: Props) {
  const router = useRouter();
  const { lines, known, selling, ready, notices, dismiss } = useCart();
  const items = linesNow({ lines, known, selling });
  const live = items.filter((i) => !i.off);
  const [values, setValues] = useState(() => {
    if (!account) return EMPTY;
    const { addresses: [first], ...me } = account;
    return { ...EMPTY, ...(first && Object.fromEntries(ADDRESS.map((k) => [k, first[k]]))), name: first?.name || me.name, email: me.email, phone: me.phone };
  });
  const [keep, setKeep] = useState(true); // the address, in the account
  const [picked, setPicked] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<string[]>([]);
  const [busy, startPlacing] = useTransition();
  const [placed, setPlaced] = useState(false);
  const alert = useRef<HTMLDivElement>(null);
  const attempt = useRef({ content: "", id: "" });

  // With one way of delivery there is nothing to choose.
  const way = methods.find((m) => String(m.id) === picked) ?? (methods.length === 1 ? methods[0] : undefined);
  const subtotal = addUp(live.map((i) => addUp(Array(i.qty).fill(i.size!.price))));
  const delivery = way && deliveryCost(way, subtotal);
  const total = addUp([subtotal, delivery ?? 0]);
  const wrong = [...problem, ...Object.entries(errors).filter(([k]) => k === "form").map(([, text]) => text)];
  const marked = Object.keys(errors).some((k) => k !== "form");

  useEffect(() => {
    if (wrong.length || marked) alert.current?.focus();
  }, [errors, problem]); // eslint-disable-line react-hooks/exhaustive-deps -- only after an answer

  const set = (key: string, value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== key)));
  };

  const readAgain = () => productsNow([...new Set(lines.map((l) => l.slug))]).then((now) => useCart.getState().sync(now, true)).catch(() => {});

  const place = () =>
    startPlacing(async () => {
      const order = { ...values, delivery: way ? String(way.id) : "", total, lines: live.map((i) => ({ slug: i.slug, ml: i.ml, units: i.units ?? 1, qty: i.qty })) };
      // The same order sent again keeps its id, so that it is never placed twice. Another order gets another one.
      const content = JSON.stringify(order);
      if (attempt.current.content !== content) attempt.current = { content, id: randomId() };
      setErrors({});
      setProblem([]);
      const answer = await placeOrder({ ...order, attempt: attempt.current.id, save: !!account && keep && !account.addresses.some((a) => sameAddress(a, values)) }).catch(() => ({ failed: true as const }));
      if ("key" in answer && answer.key) {
        setPlaced(true);
        for (const i of live) useCart.getState().setQty(i, 0);
        router.push(`/order/${answer.key}`);
      } else if ("errors" in answer && answer.errors) setErrors(answer.errors);
      else if ("closed" in answer && answer.closed) setProblem(["Online checkout is not open just now. Nothing was ordered."]);
      else if ("bag" in answer && answer.bag) {
        await readAgain();
        // The bag says itself what it had to change.
        if (!useCart.getState().notices.length) setProblem(answer.bag);
      } else if ("total" in answer && answer.total) {
        setProblem([`The price changed in the meantime. The total is now ${money(answer.total)}. Please check it, and place your order again if you agree.`]);
        await readAgain();
        router.refresh();
      } else setProblem(["The shop did not answer. Please try again: you will not order twice."]);
    });

  if (placed) return <p role="status" className="type-h3">Your order is placed. One moment…</p>;
  if (!ready || lines.length > items.length) return <p role="status" className="type-body text-muted-foreground">Loading your bag…</p>;
  if (!live.length)
    return (
      <div className="py-10">
        {notices.map((n, i) => <p key={i} className="type-body mb-2">{n}</p>)}
        <p className="type-h3">{items.length ? "Nothing in your bag can be ordered just now." : "Your bag is empty."}</p>
        <Link href="/shop" className="btn btn-solid mt-8">Browse perfumes</Link>
      </div>
    );

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) place();
      }}
      className="grid items-start gap-10 lg:grid-cols-[1.4fr_1fr] lg:gap-16"
    >
      <div className="space-y-12">
        {(wrong.length > 0 || marked || notices.length > 0) && (
          <div ref={alert} tabIndex={-1} role="alert" className="type-small rounded-2xl bg-blush p-4">
            <ul className="space-y-2">
              {wrong.map((text) => <li key={text}>{text}</li>)}
              {marked && <li>Please correct the fields marked below.</li>}
              {notices.map((n, i) => <li key={`n${i}`}>{n}</li>)}
            </ul>
            {notices.length > 0 && <button type="button" onClick={dismiss} className="link type-label mt-3 cursor-pointer">OK</button>}
          </div>
        )}
        {[{ title: "Your details", fields: FIELDS.slice(0, 3) }, { title: "Delivery address in the UK", fields: FIELDS.slice(3) }].map((part) => (
          <fieldset key={part.title}>
            <legend className="type-h3 mb-5">{part.title}</legend>
            {part.title === "Your details" && accounts && !account && <p className="type-small mb-5">Do you have an account? <Link href="/account/login?to=checkout" className="link font-medium">Log in</Link>. You can also order without one.</p>}
            {part.title !== "Your details" && account && account.addresses.length > 1 && (
              <div className="mb-5 flex flex-wrap gap-2">
                {account.addresses.map((a) => (
                  <button key={a.id} type="button" aria-pressed={sameAddress(a, values)} onClick={() => { setValues((v) => ({ ...v, name: a.name, ...Object.fromEntries(ADDRESS.map((k) => [k, a[k]])) })); setErrors({}); }} className="chip">
                    {a.address1}, {a.postcode}
                  </button>
                ))}
              </div>
            )}
            <div className="grid gap-5 sm:grid-cols-2">
              {part.fields.map((f) => (
                <Field key={f.key} id={f.key} label={f.label} type={"type" in f ? f.type : undefined} autoComplete={f.autoComplete} value={values[f.key]} error={errors[f.key]} onChange={(v) => set(f.key, v)} className={f.key === "name" || f.key.startsWith("address") ? "sm:col-span-2" : ""} />
              ))}
            </div>
            {part.title !== "Your details" && account && !account.addresses.some((a) => sameAddress(a, values)) && (
              <label className="mt-5 flex cursor-pointer items-center gap-3">
                <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} className="size-5 shrink-0 accent-primary" />
                Keep this address in my account
              </label>
            )}
          </fieldset>
        ))}
        <fieldset aria-describedby={errors.delivery ? "delivery-error" : undefined}>
          <legend className="type-h3 mb-5">Delivery</legend>
          <div className="space-y-3">
            {methods.map((m) => (
              <label key={m.id} className="flex cursor-pointer items-center gap-4 rounded-2xl border p-4 has-checked:border-foreground has-checked:bg-blush">
                <input type="radio" name="delivery" value={m.id} checked={way?.id === m.id} onChange={(e) => { setPicked(e.target.value); set("delivery", ""); }} className="size-5 shrink-0 accent-primary" />
                <span className="flex-1">
                  <span className="block font-medium">{m.name}</span>
                  <span className="type-small block text-muted-foreground">{[m.note, m.free_over !== null && m.price > 0 && `Free from ${money(m.free_over)}`].filter(Boolean).join(" · ")}</span>
                </span>
                <span>{deliveryCost(m, subtotal) ? money(deliveryCost(m, subtotal)) : "Free"}</span>
              </label>
            ))}
          </div>
          {errors.delivery && <p id="delivery-error" className="type-small mt-1.5 font-medium text-primary">{errors.delivery}</p>}
        </fieldset>
      </div>

      <section aria-labelledby="summary" className="rounded-2xl border p-6 lg:sticky lg:top-24">
        <h2 id="summary" className="type-h3 mb-2">Your order</h2>
        <ul>
          {live.map((i) => (
            <li key={`${i.slug}-${sizeLabel(i)}`} className="flex gap-4 border-b py-4">
              <ProductPhoto product={i.product} sizes="64px" className="aspect-square w-16 shrink-0 self-start overflow-hidden rounded-xl" />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{shortName(i.product)}</p>
                <p className="type-small text-muted-foreground">{i.product.brand && `${i.product.brand} · `}{sizeLabel(i)}{(i.units ?? 1) > 1 && ` · ${packName(i.product, i)}`}</p>
                <p className="type-small text-muted-foreground">Quantity {i.qty}</p>
              </div>
              <p>{money(addUp(Array(i.qty).fill(i.size!.price)))}</p>
            </li>
          ))}
        </ul>
        {items.length > live.length && <p className="type-small mt-4 text-muted-foreground">Some of your bag cannot be ordered just now. It is not in this order.</p>}
        <button type="button" onClick={() => useCart.getState().setOpen(true)} className="link type-label mt-4 cursor-pointer text-muted-foreground">Change your bag</button>
        <Totals subtotal={subtotal} delivery={delivery} total={total} vatRate={vatRate} />
        <button type="submit" disabled={busy} className="btn btn-solid mt-6 w-full disabled:cursor-default disabled:opacity-60">{busy ? "Placing your order…" : "Place order"}</button>
        <p className="type-small mt-3 text-center text-muted-foreground">No payment is taken now.</p>
      </section>
    </form>
  );
}
