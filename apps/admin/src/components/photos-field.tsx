"use client";

import { useState } from "react";
import Image from "next/image";
import { uploadPhoto } from "@/lib/upload";

type Props = {
  label: string;
  note?: React.ReactNode;
  value: string[];
  max: number;
  error?: string;
  disabled: boolean; // while another photo is uploading
  onChange: (change: (links: string[]) => string[]) => void;
  onError: (message: string) => void;
  onBusy: (busy: boolean) => void;
};

/** Several pictures in order: upload files, or paste links. */
export function PhotosField({ label, note, value, max, error, disabled, onChange, onError, onBusy }: Props) {
  const [link, setLink] = useState("");
  const [uploading, setUploading] = useState(false);
  const room = max - value.length;
  const add = (src: string) => onChange((links) => (links.includes(src) ? links : [...links, src]));

  const upload = async (files: File[]) => {
    if (files.length > room) return onError(`At most ${max} pictures. There is room for ${room} more.`);
    setUploading(true);
    onBusy(true);
    for (const file of files) {
      const result = await uploadPhoto(file);
      if ("error" in result) {
        onError(`${file.name}: ${result.error}`);
        break;
      }
      add(result.link);
    }
    setUploading(false);
    onBusy(false);
  };

  return (
    <fieldset>
      <legend className="text-sm font-medium">
        {label}
        {note}
      </legend>
      {value.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-3">
          {value.map((src, i) => (
            <li key={`${src} ${value.indexOf(src) === i ? "" : i}`} className="w-24">
              <Image src={src} alt={`${label} ${i + 1}`} width={96} height={120} unoptimized className="h-30 w-24 rounded-lg bg-blush object-cover" />
              <div className="mt-1 flex justify-between text-sm">
                <button type="button" disabled={i === 0} aria-label={`Move picture ${i + 1} earlier`} onClick={() => onChange((l) => l.toSpliced(i - 1, 2, src, l[i - 1]))} className="min-h-9 rounded-full px-3 hover:bg-blush">
                  ←
                </button>
                <button type="button" aria-label={`Remove picture ${i + 1}`} onClick={() => onChange((l) => l.filter((x) => x !== src))} className="min-h-9 rounded-full px-3 hover:bg-blush">
                  ×
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2 space-y-3">
        <label className="block text-sm">
          {uploading ? "Uploading…" : "Upload photos"}
          <input
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp"
            disabled={disabled || uploading || room < 1}
            onChange={(e) => {
              const files = [...(e.target.files ?? [])];
              if (files.length) upload(files);
              e.target.value = "";
            }}
            className="field mt-1 py-2"
          />
        </label>
        <div className="flex items-end gap-2">
          <label className="block flex-1 text-sm">
            Or paste an image link
            <input value={link} onChange={(e) => setLink(e.target.value.trim())} placeholder="https://" className="field mt-1" />
          </label>
          <button
            type="button"
            disabled={!link || room < 1}
            onClick={() => {
              if (!/^https:\/\/\S+$/.test(link) || !URL.canParse(link)) return onError("Paste a link that starts with https://.");
              add(link);
              setLink("");
            }}
            className="btn-line"
          >
            Add
          </button>
        </div>
        {error && <span className="mt-1 block text-sm text-danger">{error}</span>}
      </div>
    </fieldset>
  );
}
