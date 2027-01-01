import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isList, listInfo } from "@perfume/shared/lists";
import { findItems } from "@perfume/shared/server";
import { requireSession } from "@/lib/session";
import { ItemTable } from "@/components/item-table";

const PER_PAGE = 50;

export async function generateMetadata({ params }: PageProps<"/lists/[list]">): Promise<Metadata> {
  const { list } = await params;
  return { title: isList(list) ? listInfo(list).title : "Not found" };
}

export default async function ListPage({ params, searchParams }: PageProps<"/lists/[list]">) {
  await requireSession();
  const { list } = await params;
  if (!isList(list)) notFound();
  const { title, one } = listInfo(list);
  const { saved, merged, q: rawQ, page: rawPage } = await searchParams;
  const q = typeof rawQ === "string" ? rawQ : "";
  const page = Math.min(10000, Math.max(1, Math.floor(Number(rawPage) || 1)));
  const changed = typeof merged === "string" && /^\d{1,6}$/.test(merged) ? Number(merged) : undefined;
  const notice = saved ? "Saved." : changed === undefined ? "" : `Merged. ${changed} ${changed === 1 ? "product" : "products"} changed.`;
  const found = await findItems(list, { q, page, perPage: PER_PAGE }).catch((e) => {
    console.error("Database read failed:", e instanceof Error ? e.message : "");
  });

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <div className="flex flex-wrap gap-3">
          {list === "notes" && (
            <Link href="/lists/notes/merge" className="btn-line">
              Merge two notes
            </Link>
          )}
          <Link href={`/lists/${list}/new`} className="btn">
            Add {one}
          </Link>
        </div>
      </div>
      {found ? (
        <ItemTable key={`${list}|${q}|${page}|${notice}`} list={list} items={found.items} total={found.total} page={page} pages={Math.max(1, Math.ceil(found.total / PER_PAGE))} q={q} notice={notice} />
      ) : (
        <p role="alert" className="card mt-6 p-6 text-danger">The database could not be reached. Reload to try again.</p>
      )}
    </>
  );
}
