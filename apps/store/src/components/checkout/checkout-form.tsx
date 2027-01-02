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
import { linesNow, overLimit, useCart, type Limits } from "@/lib/cart";
import { isPaid, placeOrder } from "@/lib/checkout-actions";
import { emptyPaid } from "@/lib/paying";
import { keepPaying, readPaying } from "@/lib/paying-store";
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

const BILLING = FIELDS.filter((f) => f.key !== "email" && f.key !== "phone");
const NO_BILLING = Object.fromEntries(BILLING.map((f) => [f.key, ""])) as Record<(typeof BILLING)[number]["key"], string>;

// What was typed, until this tab is closed: for a customer who comes back from the payment page.
const TYPED = "sporshiya-checkout";
type Typed = { values: Record<Key, string>; picked: string; billing: typeof NO_BILLING; other: boolean };
function readTyped(): Typed | undefined {
  try {
    const t = JSON.parse(sessionStorage.getItem(TYPED) ?? "null");
    return t ? { values: { ...EMPTY, ...t.values }, picked: String(t.picked ?? ""), billing: { ...NO_BILLING, ...t.billing }, other: t.other === true } : undefined;
  } catch {
    return;
  }
}

type Props = { limits?: Limits; methods: Delivery[]; vatRate: number | null; accounts: boolean; account?: Account; back: boolean };

export function CheckoutForm({ limits, methods, vatRate, accounts, account, back }: Props) {
  const router = useRouter();
  const { lines, known, selling, ready, notices, dismiss } = useCart();
  const items = linesNow({ lines, known, selling, limits });
  const live = items.filter((i) => !i.off);
  const over = overLimit({ selling, limits }, live);
  const [values, setValues] = useState(() => {
    if (!account) return EMPTY;
    const { addresses: [first], ...me } = account;
    return { ...EMPTY, ...(first && Object.fromEntries(ADDRESS.map((k) => [k, first[k]]))), name: first?.name || me.name, email: me.email, phone: me.phone };
  });
  const [keep, setKeep] = useState(true); // the address, in the account
  const [picked, setPicked] = useState("");
  const [other, setOther] = useState(false); // another billing address
  const [billing, setBilling] = useState(NO_BILLING);
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<string[]>([]);
  const [busy, startPlacing] = useTransition();
  const [placed, setPlaced] = useState(""); // what is said while the next page opens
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

  useEffect(() => {
    const typed = back ? readTyped() : undefined;
    if (typed) {
      setValues(typed.values); // eslint-disable-line react-hooks/set-state-in-effect -- the server does not know it
      setPicked(typed.picked);
      setBilling(typed.billing);
      setOther(typed.other);
    }
    // The browser can show this page again as it was left.
    const again = (e: PageTransitionEvent) => e.persisted && setPlaced("");
    window.addEventListener("pageshow", again);
    return () => window.removeEventListener("pageshow", again);
  }, [back]);
  useEffect(() => {
    // Paid, but the page after the payment was never opened here.
    const paying = ready ? readPaying() : undefined;
    if (paying) isPaid(paying.key).then((paid) => paid && emptyPaid(paying.key)).catch(() => {});
  }, [ready]);

  const clear = (key: string) => setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== key)));
  const set = (key: string, value: string) => {
    setValues((v) => ({ ...v, [key]: value }));
    clear(key);
  };

  const readAgain = () => productsNow([...new Set(lines.map((l) => l.slug))]).then((now) => useCart.getState().sync(now, true)).catch(() => {});

  const place = (again = false): void =>
    startPlacing(async () => {
      const order = { ...values, terms, ...(other && { billing }), delivery: way ? String(way.id) : "", total, lines: live.map((i) => ({ slug: i.slug, ml: i.ml, units: i.units ?? 1, qty: i.qty })) };
      // The same order sent again keeps its id, so that it is never placed twice. Another order gets another one.
      const content = JSON.stringify(order);
      const paying = readPaying();
      if (again) attempt.current = { content, id: randomId() };
      else if (paying?.content === content) attempt.current = { content, id: paying.attempt };
      else if (attempt.current.content !== content) attempt.current = { content, id: randomId() };
      setErrors({});
      setProblem([]);
      const previous = paying && paying.attempt !== attempt.current.id ? paying.key : undefined;
      const answer = await placeOrder({ ...order, attempt: attempt.current.id, previous, save: !!account && keep && !account.addresses.some((a) => sameAddress(a, values)) }).catch(() => ({ failed: true as const }));
      if (previous && !("failed" in answer)) keepPaying(); // that order is over
      if ("key" in answer && answer.key) {
        if ("over" in answer && answer.over && !again) return place(true); // that order was cancelled: a new one
        if ("paid" in answer && answer.paid) {
          setPlaced("Your order is already paid. One moment…");
          return router.push(`/order/${answer.key}`);
        }
        keepPaying({ key: answer.key, attempt: attempt.current.id, content, lines: order.lines });
        try {
          sessionStorage.setItem(TYPED, JSON.stringify({ values, picked, billing, other } satisfies Typed));
        } catch {}
        setPlaced("Your order is saved. The payment page opens now…");
        if ("url" in answer && answer.url) location.assign(answer.url);
        else router.push(`/order/${answer.key}`); // with a button to try the payment again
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

  if (placed) return <p role="status" className="type-h3">{placed}</p>;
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
        if (!busy && !over) place();
      }}
      className="grid items-start gap-10 lg:grid-cols-[1.4fr_1fr] lg:gap-16"
    >
      <div className="space-y-12">
        {back && !wrong.length && !marked && <p role="status" className="type-small rounded-2xl bg-blush p-4">The payment was cancelled. No money was taken. Your bag is still here.</p>}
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
            {part.title !== "Your details" && (
              <label className="mt-5 flex cursor-pointer items-center gap-3">
                <input type="checkbox" checked={!other} onChange={(e) => setOther(!e.target.checked)} className="size-5 shrink-0 accent-primary" />
                My billing address is the same
              </label>
            )}
            {part.title !== "Your details" && account && !account.addresses.some((a) => sameAddress(a, values)) && (
              <label className="mt-5 flex cursor-pointer items-center gap-3">
                <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} className="size-5 shrink-0 accent-primary" />
                Keep this address in my account
              </label>
            )}
          </fieldset>
        ))}
        {other && (
          <fieldset>
            <legend className="type-h3 mb-5">Billing address in the UK</legend>
            <div className="grid gap-5 sm:grid-cols-2">
              {BILLING.map((f) => (
                <Field key={f.key} id={`billing_${f.key}`} label={f.label} autoComplete={`billing ${f.autoComplete}`} value={billing[f.key]} error={errors[`billing_${f.key}`]} onChange={(v) => { setBilling((b) => ({ ...b, [f.key]: v })); clear(`billing_${f.key}`); }} className={f.key === "name" || f.key.startsWith("address") ? "sm:col-span-2" : ""} />
              ))}
            </div>
          </fieldset>
        )}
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
        <label className="type-small mt-6 flex cursor-pointer items-start gap-3">
          <input type="checkbox" name="terms" checked={terms} onChange={(e) => { setTerms(e.target.checked); clear("terms"); }} aria-invalid={!!errors.terms} aria-describedby={errors.terms ? "terms-error" : undefined} className="size-5 shrink-0 accent-primary" />
          <span>I accept the <a href="/terms" target="_blank" className="link font-medium">Terms</a> and <a href="/returns" target="_blank" className="link font-medium">Returns policy</a></span>
        </label>
        {errors.terms && <p id="terms-error" className="type-small mt-1.5 font-medium text-primary">{errors.terms}</p>}
        {over && <p role="alert" className="type-small mt-6 rounded-2xl bg-blush p-4">{over}</p>}
        <button type="submit" disabled={busy || !!over} className="btn btn-solid mt-6 w-full disabled:cursor-default disabled:opacity-60">{busy ? "One moment…" : delivery === undefined ? "Pay by card" : `Pay ${money(total)}`}</button>
        <p className="type-small mt-3 text-center text-muted-foreground">You pay on the safe page of Stripe, by card, Apple Pay or Google Pay.</p>
      </section>
    </form>
  );
}
