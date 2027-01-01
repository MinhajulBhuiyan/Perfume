"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { families, HOW_TO_WEAR, storePhotos, type Product } from "@perfume/shared";
import type { Errors } from "@perfume/shared/validate";
import { saveProduct } from "@/lib/actions";

const start = (p?: Product) => ({
  name: p?.name ?? "",
  family: p?.family ?? "Oud",
  line: p?.line ?? "",
  description: p?.description ?? "",
  howToWear: p?.howToWear ?? HOW_TO_WEAR,
  top: p?.notes.top.join(", ") ?? "",
  heart: p?.notes.heart.join(", ") ?? "",
  base: p?.notes.base.join(", ") ?? "",
  image: p?.image ?? "",
  notesImage: p?.notesImage ?? "",
  visible: p?.visible ?? true,
  bestSeller: p?.bestSeller ?? false,
  ownPhoto: p?.ownPhoto ?? false,
  sizes: (p?.sizes ?? [{ ml: 30 }, { ml: 50 }, { ml: 100 }]).map((s) => ({
    ml: String(s.ml),
    price: "price" in s ? String(s.price) : "",
    stock: "stock" in s ? String(s.stock) : "",
  })),
});

type Values = ReturnType<typeof start>;

export function ProductForm({ product, storeUrl }: { product?: Product; storeUrl: string }) {
  const [values, setValues] = useState(() => start(product));
  const [errors, setErrors] = useState<Errors>({});
  const [busy, startSaving] = useTransition();

  // Changing a field clears its old error.
  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== key)));
  };
  const setSize = (i: number, key: "ml" | "price" | "stock", value: string) =>
    set("sizes", values.sizes.map((s, j) => (j === i ? { ...s, [key]: value } : s)));

  const problem = (key: string) =>
    errors[key] && (
      <span id={`${key}-error`} className="mt-1 block text-sm text-danger">
        {errors[key]}
      </span>
    );

  const text = (key: "name" | "line" | "top" | "heart" | "base", label: string, hint?: string) => (
    <label className="block text-sm font-medium">
      {label}
      {hint && <span className="font-normal text-ink-soft"> ({hint})</span>}
      <input value={values[key]} onChange={(e) => set(key, e.target.value)} aria-invalid={!!errors[key]} className="field mt-1" />
      {problem(key)}
    </label>
  );

  const area = (key: "description" | "howToWear", label: string) => (
    <label className="block text-sm font-medium">
      {label}
      <textarea value={values[key]} onChange={(e) => set(key, e.target.value)} rows={3} aria-invalid={!!errors[key]} className="field mt-1 py-2" />
      {problem(key)}
    </label>
  );

  const photo = (key: "image" | "notesImage", label: string, choices: string[]) => {
    const value = values[key];
    const src = value.startsWith("/") ? storeUrl + value : value;
    return (
      <fieldset>
        <legend className="text-sm font-medium">{label}</legend>
        <div className="mt-2 flex flex-wrap items-start gap-4">
          <div className="grid h-40 w-32 shrink-0 place-items-center overflow-hidden rounded-lg bg-blush text-center text-xs text-ink-soft">
            {/^(https:\/\/|\/images\/)/.test(value) ? (
              <Image key={src} src={src} alt={`Preview of the ${label.toLowerCase()}`} width={128} height={160} unoptimized className="h-full w-full object-cover" />
            ) : (
              "No photo"
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap gap-2">
              {choices.map((c) => (
                <button key={c} type="button" aria-pressed={value === c} aria-label={`Use ${c.split("/").pop()}`} title={c.split("/").pop()} onClick={() => set(key, c)} className="overflow-hidden rounded-lg border-2 border-transparent aria-pressed:border-brown">
                  <Image src={storeUrl + c} alt="" width={44} height={56} unoptimized className="h-14 w-11 bg-blush object-cover" />
                </button>
              ))}
            </div>
            <label className="block text-sm">
              Or paste an image link
              <input value={value} onChange={(e) => set(key, e.target.value.trim())} placeholder="https://" aria-invalid={!!errors[key]} className="field mt-1" />
            </label>
            {problem(key)}
          </div>
        </div>
      </fieldset>
    );
  };

  const check = (key: "visible" | "bestSeller" | "ownPhoto", label: string) => (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={values[key]} onChange={(e) => set(key, e.target.checked)} className="size-5 accent-brown" />
      {label}
    </label>
  );

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        startSaving(async () => {
          const result = await saveProduct(product?.id ?? null, values);
          if (result) setErrors(result.errors);
        });
      }}
      className="mt-6 max-w-3xl space-y-6"
    >
      {Object.keys(errors).length > 0 && (
        <p role="alert" className="rounded-lg border border-danger px-4 py-3 text-sm text-danger">
          {errors.form ?? errors.slug ?? errors.id ?? "Please correct the fields marked below."}
        </p>
      )}

      <div className="card space-y-4 p-5">
        {text("name", "Name")}
        <label className="block text-sm font-medium">
          Family
          <select value={values.family} onChange={(e) => set("family", e.target.value as Values["family"])} className="field mt-1">
            {families.map((f) => (
              <option key={f.name}>{f.name}</option>
            ))}
          </select>
          {problem("family")}
        </label>
        {text("line", "Tagline")}
        {area("description", "Description")}
        {area("howToWear", "How to wear it")}
        {text("top", "Top notes", "separate with commas")}
        {text("heart", "Heart notes", "separate with commas")}
        {text("base", "Base notes", "separate with commas")}
      </div>

      <div className="card p-5">
        <h2 className="font-semibold">Sizes, prices and stock</h2>
        <table className="mt-3 w-full text-left text-sm">
          <thead className="text-ink-soft">
            <tr>
              <th scope="col" className="pr-2 font-medium">Size (ml)</th>
              <th scope="col" className="pr-2 font-medium">Price (£)</th>
              <th scope="col" className="pr-2 font-medium">Stock</th>
              <th scope="col">
                <span className="sr-only">Remove</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {values.sizes.map((size, i) => (
              <tr key={i} className="align-top">
                {(["ml", "price", "stock"] as const).map((k) => (
                  <td key={k} className="py-1 pr-2">
                    <input value={size[k]} onChange={(e) => setSize(i, k, e.target.value)} inputMode="decimal" aria-label={`Size ${i + 1} ${k}`} className="field" />
                    {k === "ml" && problem(`size${i}`)}
                  </td>
                ))}
                <td className="py-1">
                  <button type="button" disabled={values.sizes.length < 2} onClick={() => set("sizes", values.sizes.filter((_, j) => j !== i))} className="btn-line">
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {problem("sizes")}
        <button type="button" disabled={values.sizes.length > 3} onClick={() => set("sizes", [...values.sizes, { ml: "", price: "", stock: "" }])} className="btn-line mt-3">
          Add size
        </button>
      </div>

      <div className="card space-y-6 p-5">
        {photo("image", "Bottle photo", storePhotos.bottle)}
        {photo("notesImage", "Ingredient photo (optional)", storePhotos.notes)}
        {check("ownPhoto", "This is our own product photo (removes the “Sample image” label)")}
      </div>

      <div className="card space-y-3 p-5">
        {check("visible", "Visible in the store")}
        {check("bestSeller", "Best seller (listed first in the shop)")}
      </div>

      <div className="flex gap-3">
        <button type="submit" disabled={busy} className="btn">
          {busy ? "Saving…" : "Save product"}
        </button>
        <Link href="/" className="btn-line">
          Cancel
        </Link>
      </div>
    </form>
  );
}
