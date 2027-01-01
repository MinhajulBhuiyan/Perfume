import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isList } from "@perfume/shared/lists";
import { getChoices, getItem } from "@perfume/shared/server";
import { requireSession } from "@/lib/session";
import { ItemForm } from "@/components/item-form";

export const metadata: Metadata = { title: "Edit" };

export default async function EditItemPage({ params }: PageProps<"/lists/[list]/[id]">) {
  await requireSession();
  const { list, id } = await params;
  if (!isList(list) || !/^\d{1,15}$/.test(id)) notFound();
  const [item, choices] = await Promise.all([getItem(list, id), getChoices(list, id)]);
  if (!item) notFound();
  return (
    <>
      <h1 className="text-2xl font-semibold">Edit {item.name}</h1>
      <ItemForm key={id} list={list} id={id} item={item} choices={choices} />
    </>
  );
}
