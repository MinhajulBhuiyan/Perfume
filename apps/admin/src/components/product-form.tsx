"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import type { Product } from "@perfume/shared";
import type { Lists } from "@perfume/shared/server";
import type { Errors } from "@perfume/shared/validate";
import { saveProduct } from "@/lib/actions";
import { PhotoField } from "./photo-field";

const start = (p?: Product) => ({
  name: p?.name ?? "",
  family: p?.family ?? "",
  brand: p?.brand ?? "",
  categories: p?.categories ?? [],
  photos: p?.photos ?? [],
  line: p?.line ?? "",
  description: p?.description ?? "",
  howToWear: p?.howToWear ?? "",
  top: p?.notes.top.join(", ") ?? "",
  heart: p?.notes.heart.join(", ") ?? "",
  base: p?.notes.base.join(", ") ?? "",
  image: p?.image ?? "",
  notesImage: p?.notesImage ?? "",
  visible: p?.visible ?? true,
  bestSeller: p?.bestSeller ?? false,
  sizes: (p?.sizes ?? [{ ml: 100, units: 1 }]).map((s) => ({
    ml: String(s.ml),
    units: String(s.units),
    price: "price" in s ? String(s.price) : "",
    stock: "stock" in s && s.stock !== null ? String(s.stock) : "",
  })),
});

type Values = ReturnType<typeof start>;

export function ProductForm({ product, lists }: { product?: Product; lists: Lists }) {
  const [values, setValues] = useState(() => start(product));
  const [errors, setErrors] = useState<Errors>({});
  const [busy, startSaving] = useTransition();
  const [uploading, setUploading] = useState(false);

  // Changing a field clears its old error.
  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== key)));
  };
  const setSize = (i: number, key: "ml" | "units" | "price" | "stock", value: string) =>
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

  const photo = (key: "image" | "notesImage", label: string) => (
    <PhotoField
      label={label}
      value={values[key]}
      error={errors[key]}
      disabled={uploading}
      onChange={(link) => set(key, link)}
      onError={(message) => setErrors((e) => ({ ...e, [key]: message }))}
      onBusy={setUploading}
    />
  );

  const check = (key: "visible" | "bestSeller", label: string) => (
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
          Brand
          <input list="brands" value={values.brand} onChange={(e) => set("brand", e.target.value)} className="field mt-1" />
          <datalist id="brands">
            {lists.brands.map((b) => (
              <option key={b} value={b} />
            ))}
          </datalist>
          {problem("brand")}
        </label>
        <fieldset className="flex flex-wrap gap-4 text-sm">
          <legend className="mb-1 font-medium">Categories</legend>
          {lists.categories.map((c) => (
            <label key={c} className="flex items-center gap-2">
              <input type="checkbox" checked={values.categories.includes(c)} onChange={(e) => set("categories", e.target.checked ? [...values.categories, c] : values.categories.filter((x) => x !== c))} className="size-5 accent-brown" />
              {c}
            </label>
          ))}
        </fieldset>
        <label className="block text-sm font-medium">
          Family
          <select value={values.family} onChange={(e) => set("family", e.target.value)} className="field mt-1">
            <option value="">None</option>
            {lists.families.map((f) => (
              <option key={f}>{f}</option>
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
              <th scope="col" className="pr-2 font-medium">Bottles in pack</th>
              <th scope="col" className="pr-2 font-medium">Price (£)</th>
              <th scope="col" className="pr-2 font-medium">Stock (empty = in stock)</th>
              <th scope="col">
                <span className="sr-only">Remove</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {values.sizes.map((size, i) => (
              <tr key={i} className="align-top">
                {(["ml", "units", "price", "stock"] as const).map((k) => (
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
        <button type="button" disabled={values.sizes.length > 5} onClick={() => set("sizes", [...values.sizes, { ml: "", units: "1", price: "", stock: "" }])} className="btn-line mt-3">
          Add size
        </button>
      </div>

      <div className="card space-y-6 p-5">
        {photo("image", "Bottle photo")}
        {photo("notesImage", "Ingredient photo (optional)")}
      </div>

      <div className="card space-y-3 p-5">
        {check("visible", "Visible in the store")}
        {check("bestSeller", "Best seller (listed first in the shop)")}
      </div>

      <div className="flex gap-3">
        <button type="submit" disabled={busy || uploading} className="btn">
          {busy ? "Saving…" : "Save product"}
        </button>
        <Link href="/" className="btn-line">
          Cancel
        </Link>
      </div>
    </form>
  );
}
