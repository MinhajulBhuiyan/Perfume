import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPage } from "@perfume/shared/server";
import { isPage, pageInfo } from "@perfume/shared/site";
import { InfoPageForm } from "@/components/info-page-form";
import { requireSession } from "@/lib/session";
import { readOr } from "@/lib/site-read";

export const metadata: Metadata = { title: "Edit page" };

export default async function EditInfoPage({ params }: PageProps<"/pages/[slug]">) {
  await requireSession();
  const { slug } = await params;
  if (!isPage(slug)) notFound();
  const { data, instead } = await readOr(getPage(slug));
  return (
    <>
      <h1 className="text-2xl font-semibold">Edit {pageInfo(slug).title}</h1>
      {instead ?? <InfoPageForm slug={slug} page={data!} />}
    </>
  );
}
