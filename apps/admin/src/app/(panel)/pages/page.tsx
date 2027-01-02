import type { Metadata } from "next";
import Link from "next/link";
import { getPages } from "@perfume/shared/server";
import { blanks, isPage, pageInfo } from "@perfume/shared/site";
import { plainText } from "@perfume/shared/rich";
import { requireSession } from "@/lib/session";
import { readOr } from "@/lib/site-read";

export const metadata: Metadata = { title: "Information pages" };

export default async function InfoPagesPage({ searchParams }: PageProps<"/pages">) {
  await requireSession();
  const { saved } = await searchParams;
  const { data, instead } = await readOr(getPages());
  return (
    <>
      <h1 className="text-2xl font-semibold">Information pages</h1>
      <p className="mt-2 max-w-3xl text-sm text-ink-soft">A published page is in the footer of the shop within a minute. Customers cannot see a draft. Ask a legal adviser to check Returns and refunds, Privacy and Terms before you publish them.</p>
      {isPage(saved) && <p role="status" className="mt-4 rounded-lg bg-blush px-4 py-3 text-sm">{pageInfo(saved).title} is saved.</p>}
      {instead ?? (
        <ul className="card mt-6 max-w-3xl divide-y divide-line px-5">
          {data!.map((p) => {
            const left = blanks(`${p.title} ${p.body || plainText(p.rich ?? undefined)}`).length;
            return (
              <li key={p.slug} className="flex flex-wrap items-center gap-3 py-4">
                <div className="min-w-48 flex-1 text-sm">
                  <p className="font-medium">{p.title} <span className={`ml-1 rounded-full px-2 py-0.5 text-xs font-normal ${p.published ? "bg-blush" : "bg-cream"}`}>{p.published ? "Published" : "Draft"}</span></p>
                  <p className="text-ink-soft">/{p.slug}{left > 0 && ` · ${left} ${left === 1 ? "blank" : "blanks"} to fill in`}</p>
                </div>
                <Link href={`/pages/${p.slug}`} aria-label={`Edit ${p.title}`} className="btn-line">Edit</Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
