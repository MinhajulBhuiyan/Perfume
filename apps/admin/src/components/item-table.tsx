"use client";

import { useState, useTransition } from "react";
import Form from "next/form";
import Link from "next/link";
import { listInfo, usageText, type Item, type ListName } from "@perfume/shared/lists";
import { deleteListItem } from "@/lib/list-actions";

type Props = { list: ListName; items: Item[]; total: number; page: number; pages: number; q: string; notice: string };

/** One of the panel's lists: search, and edit or delete each item. */
export function ItemTable({ list, items, total, page, pages, q, notice }: Props) {
  const { title, one, about } = listInfo(list);
  const [message, setMessage] = useState({ text: notice, bad: false });
  const [busy, startDeleting] = useTransition();
  const here = `/lists/${list}`;
  const link = (n: number) => `${here}?${new URLSearchParams({ q, page: String(n) })}`;
  const columns = ["Name", ...(about ? [about.label] : []), "Used by", "Actions"];

  const remove = (item: Item) => {
    // One that is in use is not deleted, so there is nothing to confirm.
    if (!item.usage.length && !window.confirm(`Delete ${item.name}? This cannot be undone here.`)) return;
    startDeleting(async () => {
      const problem = await deleteListItem(list, item.id);
      setMessage(problem ? { text: `${item.name}: ${problem}`, bad: true } : { text: `${item.name} is deleted.`, bad: false });
    });
  };

  return (
    <>
      <p role="status" className={message.text ? `mt-4 rounded-lg px-4 py-3 text-sm ${message.bad ? "border border-danger text-danger" : "bg-blush"}` : "sr-only"}>
        {message.text}
      </p>
      <Form action={here} className="mt-6 flex flex-wrap gap-3">
        <input name="q" defaultValue={q} placeholder="Search name" aria-label={`Search ${title.toLowerCase()}`} className="field max-w-xs" />
        <button type="submit" className="btn-line">
          Search
        </button>
        <p className="self-center text-sm text-ink-soft" aria-live="polite">
          {total} {total === 1 ? one : title.toLowerCase()}
        </p>
      </Form>

      <div className="card mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line text-ink-soft">
            <tr>
              {columns.map((h) => (
                <th key={h} scope="col" className="px-3 py-3 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-b border-line last:border-0">
                <th scope="row" className="px-3 py-2 font-medium">
                  {item.name}
                  {item.marks.map((m) => (
                    <span key={m} className="ml-2 rounded-full bg-blush px-2 py-0.5 text-xs font-normal">
                      {m}
                    </span>
                  ))}
                </th>
                {about && <td className="px-3 py-2">{item.about}</td>}
                <td className="px-3 py-2">{usageText(item.usage) || <span className="text-ink-soft">Not used</span>}</td>
                <td className="px-3 py-2">
                  <div className="flex flex-col gap-2 xl:flex-row">
                    <Link href={`${here}/${item.id}`} aria-label={`Edit ${item.name}`} className="btn-line w-full xl:w-auto">
                      Edit
                    </Link>
                    {list === "notes" && (
                      <Link href={`${here}/merge?wrong=${item.id}`} aria-label={`Merge ${item.name} into another note`} className="btn-line w-full xl:w-auto">
                        Merge
                      </Link>
                    )}
                    <button type="button" disabled={busy} onClick={() => remove(item)} aria-label={`Delete ${item.name}`} className="btn-line w-full xl:w-auto">
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {!items.length && (
              <tr>
                <td colSpan={columns.length} className="px-3 py-8 text-center text-ink-soft">
                  {q ? `No ${title.toLowerCase()} match.` : `No ${title.toLowerCase()} yet.`}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-4 flex items-center gap-3 text-sm">
          {page > 1 && <Link href={link(Math.min(page - 1, pages))} className="btn-line">Previous</Link>}
          Page {Math.min(page, pages)} of {pages}
          {page < pages && <Link href={link(page + 1)} className="btn-line">Next</Link>}
        </nav>
      )}
    </>
  );
}
