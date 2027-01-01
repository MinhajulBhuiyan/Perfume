import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isList, listInfo } from "@perfume/shared/lists";
import { getChoices } from "@perfume/shared/server";
import { requireSession } from "@/lib/session";
import { ItemForm } from "@/components/item-form";

export const metadata: Metadata = { title: "Add" };

export default async function NewItemPage({ params }: PageProps<"/lists/[list]/new">) {
  await requireSession();
  const { list } = await params;
  if (!isList(list)) notFound();
  return (
    <>
      <h1 className="text-2xl font-semibold">Add {listInfo(list).one}</h1>
      <ItemForm list={list} choices={await getChoices(list)} />
    </>
  );
}
