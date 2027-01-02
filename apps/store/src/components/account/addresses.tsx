"use client";

import { useState, useTransition } from "react";
import type { Address } from "@perfume/shared/accounts";
import { removeAddressAction, saveAddressAction } from "@/lib/account-actions";
import { AccountForm, type FormField } from "./account-form";

const FIELDS: FormField[] = [
  { key: "name", label: "Full name", autoComplete: "name" },
  { key: "address1", label: "House number and street", autoComplete: "address-line1" },
  { key: "address2", label: "Flat or building (optional)", autoComplete: "address-line2" },
  { key: "town", label: "Town or city", autoComplete: "address-level2" },
  { key: "county", label: "County (optional)", autoComplete: "address-level1" },
  { key: "postcode", label: "Postcode", autoComplete: "postal-code" },
  { key: "usual", label: "Use this address first at checkout", check: true },
];

export function Addresses({ addresses, name }: { addresses: Address[]; name: string }) {
  const [editing, setEditing] = useState<number | "new" | undefined>(addresses.length ? undefined : "new");
  const [problem, setProblem] = useState("");
  const [busy, startDeleting] = useTransition();
  const close = () => setEditing(undefined);

  const remove = (a: Address) => {
    if (!window.confirm(`Delete the address ${a.address1}, ${a.postcode}? Your orders stay as they are.`)) return;
    startDeleting(async () => setProblem((await removeAddressAction(a.id).catch(() => undefined))?.errors?.form ?? ""));
  };

  return (
    <>
      {problem && <p role="alert" className="type-small mb-5 rounded-2xl bg-blush p-4">{problem}</p>}
      <ul className="space-y-4">
        {addresses.map((a) => (
          <li key={a.id} className="rounded-2xl border p-6">
            {editing === a.id ? (
              <AccountForm fields={FIELDS} start={{ name: a.name, address1: a.address1, address2: a.address2, town: a.town, county: a.county, postcode: a.postcode, usual: a.usual ? "yes" : "" }} action={saveAddressAction.bind(null, a.id)} button="Save address" onDone={close} onCancel={close} />
            ) : (
              <div className="flex flex-wrap items-start justify-between gap-5">
                <div>
                  {a.usual && <p className="eyebrow mb-2">Used first</p>}
                  <address className="type-body not-italic">
                    {[a.name, a.address1, a.address2, a.town, a.county, a.postcode].filter(Boolean).map((line, i) => <span key={i} className="block">{line}</span>)}
                  </address>
                </div>
                <div className="flex gap-5">
                  <button type="button" onClick={() => setEditing(a.id)} aria-label={`Edit ${a.address1}`} className="link type-label cursor-pointer">Edit</button>
                  <button type="button" disabled={busy} onClick={() => remove(a)} aria-label={`Delete ${a.address1}`} className="link type-label cursor-pointer text-muted-foreground">Delete</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
      {editing === "new" ? (
        <div className="mt-4 rounded-2xl border p-6">
          <h2 className="type-h3 mb-5">New address</h2>
          <AccountForm fields={FIELDS} start={{ name, usual: addresses.length ? "" : "yes" }} action={saveAddressAction.bind(null, null)} button="Save address" onDone={close} onCancel={addresses.length ? close : undefined} />
        </div>
      ) : (
        <button type="button" onClick={() => setEditing("new")} className="btn btn-line mt-6">Add an address</button>
      )}
    </>
  );
}
