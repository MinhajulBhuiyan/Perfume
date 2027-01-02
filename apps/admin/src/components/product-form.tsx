"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  changesOf, emptyProduct, emptySize, MAX_SIZES, PRIVATE_FIELDS, PRODUCT_FIELDS, SECTIONS, SIZE_FIELDS, tabOf, TABS,
  type Errors, type Option, type Options, type ProductField, type ProductValues, type Tab, type Value, type Values,
} from "@perfume/shared/product-fields";
import { saveProduct } from "@/lib/actions";
import type { Choices } from "@perfume/shared/lists";
import { BrandWindow } from "./brand-window";
import { ProductFieldInput } from "./product-field";
import { useUnsaved } from "./use-unsaved";

type Size = { key: number; id: string | null; values: Values; before: Values; reserved: number };
const tabs = Object.keys(TABS) as Tab[];

type Props = { id?: string; product?: ProductValues; options: Options; brandChoices: Choices };

export function ProductForm({ id, product, options: given, brandChoices }: Props) {
  // A brand that was added here is in the list at once.
  const [added, setAdded] = useState<Option[]>([]);
  const options = { ...given, brands: [...given.brands, ...added.filter((a) => !given.brands.some((b) => b.id === a.id))] };
  const [addingBrand, setAddingBrand] = useState(false);
  const [before] = useState<Values>(() => product?.values ?? emptyProduct());
  const [values, setValues] = useState(before);
  const [sizes, setSizes] = useState<Size[]>(() => product?.sizes.map((s, key) => ({ ...s, key, before: s.values })) ?? [{ key: 0, id: null, values: { ...emptySize(), ml: "100" }, before: {}, reserved: 0 }]);
  const [removed, setRemoved] = useState<string[]>([]);
  const nextKey = useRef(sizes.length);
  const [errors, setErrors] = useState<Errors>({});
  const [tab, setTab] = useState<Tab>("basic");
  const [busy, startSaving] = useTransition();
  const [uploading, setUploading] = useState(false);

  const changes = {
    values: changesOf(values, before),
    sizes: sizes.map((s) => ({ id: s.id, values: changesOf(s.values, s.before) })),
    removed,
  };
  // A new product starts with one size that is already partly filled in.
  const [first] = useState(() => JSON.stringify(changes));
  useUnsaved(JSON.stringify(changes) !== first);

  // Changing a field clears its old error.
  const clear = (key: string) => setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => k !== key)));
  const fail = (key: string, message: string) => setErrors((e) => ({ ...e, [key]: message }));
  const next = (old: Values, key: string, value: Value | ((old: Value) => Value)) => ({ ...old, [key]: typeof value === "function" ? value(old[key]) : value });

  const set = (key: string, value: Value | ((old: Value) => Value)) => {
    // Another country means another city.
    const city = PRODUCT_FIELDS.find((f) => f.within === key)?.key;
    setValues((v) => ({ ...next(v, key, value), ...(city ? { [city]: "" } : {}) }));
    clear(key);
  };
  const setSize = (size: Size, i: number, key: string, value: Value | ((old: Value) => Value)) => {
    setSizes((all) => all.map((s) => (s.key === size.key ? { ...s, values: next(s.values, key, value) } : s)));
    clear(`size${i}.${key}`);
    clear("sizes");
  };
  const removeSize = (size: Size) => {
    if (size.id && !window.confirm(`Remove the size ${size.before.ml} ml? When you save, its stock, SKU and cost details are deleted too.`)) return;
    setSizes((all) => all.filter((s) => s.key !== size.key));
    if (size.id) setRemoved((r) => [...r, size.id!]);
    // Errors are kept by place in the list, so they no longer fit.
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !k.startsWith("size"))));
  };

  const save = () =>
    startSaving(async () => {
      const problems = await saveProduct(id ?? null, changes);
      if (!problems) return;
      setErrors(problems);
      // Go to the first tab with a mistake, unless there is one here.
      const wrong = Object.keys(problems).map(tabOf);
      if (!wrong.includes(tab)) setTab(tabs.find((t) => wrong.includes(t)) ?? tab);
      window.scrollTo({ top: 0 });
    });

  const mistakes = (t: Tab) => Object.keys(errors).filter((k) => tabOf(k) === t).length;
  const field = (f: ProductField) => (
    <ProductFieldInput key={f.key} field={f} values={values} options={options} error={errors[f.key]} uploading={uploading} onChange={set} onError={(m) => fail(f.key, m)} onBusy={setUploading} />
  );
  const sizeField = (size: Size, i: number, f: ProductField) => (
    <ProductFieldInput
      key={f.key}
      field={f}
      prefix={`size${size.key}-`}
      values={size.values}
      options={options}
      error={errors[`size${i}.${f.key}`]}
      uploading={uploading}
      onChange={(key, value) => setSize(size, i, key, value)}
      onError={(m) => fail(`size${i}.${f.key}`, m)}
      onBusy={setUploading}
    />
  );
  const grid = "grid gap-4 sm:grid-cols-2";

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="mt-6 max-w-3xl space-y-6"
    >
      <div
        role="tablist"
        aria-label="Parts of the product"
        className="flex flex-wrap gap-1 border-b border-line pb-3"
        onKeyDown={(e) => {
          const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
          if (!step) return;
          const to = tabs[(tabs.indexOf(tab) + step + tabs.length) % tabs.length];
          setTab(to);
          document.getElementById(`tab-${to}`)?.focus();
        }}
      >
        {tabs.map((t) => (
          <button
            key={t}
            id={`tab-${t}`}
            type="button"
            role="tab"
            aria-selected={t === tab}
            aria-controls={`panel-${t}`}
            tabIndex={t === tab ? 0 : -1}
            onClick={() => setTab(t)}
            className={`min-h-11 rounded-lg px-3 text-sm font-medium ${t === tab ? "bg-blush" : "hover:bg-white"}`}
          >
            {TABS[t]}
            {mistakes(t) > 0 && (
              <span className="ml-2 rounded-full bg-danger px-2 py-0.5 text-xs text-white">
                {mistakes(t)}
                <span className="sr-only"> to correct</span>
              </span>
            )}
          </button>
        ))}
      </div>

      {Object.keys(errors).length > 0 && (
        <p role="alert" className="rounded-lg border border-danger px-4 py-3 text-sm text-danger">
          {errors.form ?? errors.sizes ?? "Not saved yet. Please correct the fields marked in red."}
        </p>
      )}

      {/* All tabs stay in the page, so nothing that is typed is lost. */}
      {tabs.map((t) => (
        <div key={t} id={`panel-${t}`} role="tabpanel" aria-labelledby={`tab-${t}`} hidden={t !== tab} className="space-y-6">
          {t !== "sizes" &&
            SECTIONS[t].map((section) => (
              <section key={section.title} className="card space-y-4 p-5">
                <h2 className="font-semibold">{section.title}</h2>
                {section.fields.map((f) =>
                  f.key !== "brand_id" ? field(f) : (
                    <div key={f.key} className="space-y-2">
                      {field(f)}
                      <button type="button" onClick={() => setAddingBrand(true)} className="btn-line">
                        Add a new brand
                      </button>
                    </div>
                  ),
                )}
                {t === "basic" && section.title === "Product" && product && (
                  <p className="text-sm text-ink-soft">
                    Link in the shop: /product/{product.slug}
                    <br />
                    It stays the same when you change the name, so old links keep working.
                  </p>
                )}
              </section>
            ))}
          {t === "sizes" && (
            <>
              {sizes.map((size, i) => {
                const show = (f: ProductField) => sizeField(size, i, f);
                return (
                  <section key={size.key} aria-label={`Size ${i + 1}`} className="card space-y-4 p-5">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="font-semibold">Size {i + 1}</h2>
                      <button type="button" disabled={sizes.length < 2} onClick={() => removeSize(size)} className="btn-line">
                        Remove
                      </button>
                    </div>
                    <div className={grid}>{SIZE_FIELDS.filter((f) => f.kind !== "check" && f.kind !== "picture").map(show)}</div>
                    {size.reserved > 0 && <p className="text-sm text-ink-soft">Reserved for orders: {size.reserved}</p>}
                    <div className="space-y-3">{SIZE_FIELDS.filter((f) => f.kind === "check").map(show)}</div>
                    {SIZE_FIELDS.filter((f) => f.kind === "picture").map(show)}
                    <fieldset className="space-y-4 rounded-lg border border-line bg-cream p-4">
                      <legend className="rounded-full bg-blush px-3 text-sm font-medium">Private: customers can never see this</legend>
                      {PRIVATE_FIELDS.map(show)}
                    </fieldset>
                  </section>
                );
              })}
              <button
                type="button"
                disabled={sizes.length >= MAX_SIZES}
                onClick={() => setSizes((all) => [...all, { key: nextKey.current++, id: null, values: emptySize(), before: {}, reserved: 0 }])}
                className="btn-line"
              >
                Add size
              </button>
            </>
          )}
        </div>
      ))}

      <div className="flex gap-3">
        <button type="submit" disabled={busy || uploading} className="btn">
          {busy ? "Saving…" : "Save product"}
        </button>
        <Link href="/" className="btn-line">
          Cancel
        </Link>
      </div>
      {addingBrand && (
        <BrandWindow
          choices={brandChoices}
          onClose={() => setAddingBrand(false)}
          onSaved={(brand) => {
            setAdded((a) => [...a, brand]);
            set("brand_id", brand.id);
            setAddingBrand(false);
          }}
        />
      )}
    </form>
  );
}
