"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import type { Choices } from "@perfume/shared/lists";
import type { Option } from "@perfume/shared/product-fields";
import { ItemForm } from "./item-form";

type Props = { choices: Choices; onSaved: (brand: Option) => void; onClose: () => void };

/** The brand form in a window over the product form, so that what was typed there stays. */
export function BrandWindow({ choices, onSaved, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  // Outside the product form: a form cannot be inside another one.
  return createPortal(
    <dialog ref={ref} onClose={onClose} aria-labelledby="new-brand" className="m-auto max-h-[90dvh] w-[min(48rem,calc(100%-2rem))] overflow-y-auto rounded-2xl border border-line bg-cream p-5 text-ink backdrop:bg-ink/40">
      <h2 id="new-brand" className="text-xl font-semibold">
        Add a new brand
      </h2>
      <p className="mt-1 text-sm text-ink-soft">Only the name is needed. You can fill in the rest later, in Brands.</p>
      <ItemForm list="brands" choices={choices} onSaved={(id, name) => onSaved({ id, name })} onCancel={onClose} />
    </dialog>,
    document.body,
  );
}
