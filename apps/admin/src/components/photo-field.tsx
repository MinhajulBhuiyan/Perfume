"use client";

import { useState } from "react";
import Image from "next/image";
import { uploadPhoto } from "@/lib/upload";

type Props = {
  label: string;
  note?: React.ReactNode; // beside the label
  value: string;
  error?: string;
  disabled: boolean; // while another photo is uploading
  whole?: boolean; // show all of it, as for a logo
  onChange: (link: string) => void;
  onError: (message: string) => void;
  onBusy: (busy: boolean) => void;
};

/** A picture: upload a file, or paste a link. */
export function PhotoField({ label, note, value, error, disabled, whole, onChange, onError, onBusy }: Props) {
  const [uploading, setUploading] = useState(false);

  const upload = async (file: File) => {
    setUploading(true);
    onBusy(true);
    const result = await uploadPhoto(file);
    if ("link" in result) onChange(result.link);
    else onError(result.error);
    setUploading(false);
    onBusy(false);
  };

  return (
    <fieldset>
      <legend className="text-sm font-medium">
        {label}
        {note}
      </legend>
      <div className="mt-2 flex flex-wrap items-start gap-4">
        <div className="grid h-40 w-32 shrink-0 place-items-center overflow-hidden rounded-lg bg-blush text-center text-xs text-ink-soft">
          {value.startsWith("https://") ? (
            <Image key={value} src={value} alt={`Preview of the ${label.toLowerCase()}`} width={128} height={160} unoptimized className={`h-full w-full ${whole ? "object-contain" : "object-cover"}`} />
          ) : (
            "No photo"
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          <label className="block text-sm">
            {uploading ? "Uploading…" : "Upload a photo"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={disabled || uploading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) upload(file);
                e.target.value = "";
              }}
              className="field mt-1 py-2"
            />
          </label>
          <label className="block text-sm">
            Or paste an image link
            <input value={value} onChange={(e) => onChange(e.target.value.trim())} placeholder="https://" aria-invalid={!!error} className="field mt-1" />
          </label>
          {error && <span className="mt-1 block text-sm text-danger">{error}</span>}
        </div>
      </div>
    </fieldset>
  );
}
