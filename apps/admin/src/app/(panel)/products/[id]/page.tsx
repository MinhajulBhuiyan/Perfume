import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { adminCatalog } from "@perfume/shared/server";
import { requireSession } from "@/lib/session";
import { ProductForm } from "@/components/product-form";

export const metadata: Metadata = { title: "Edit product" };

export default async function EditProductPage({ params }: PageProps<"/products/[id]">) {
  await requireSession();
  const { id } = await params;
  const [{ products: [product] }, lists] = await Promise.all([adminCatalog.find({ ids: [id], perPage: 1 }), adminCatalog.lists()]);
  if (!product) notFound();
  return (
    <>
      <h1 className="text-2xl font-semibold">Edit {product.name}</h1>
      <ProductForm key={product.id} product={product} lists={lists} />
    </>
  );
}
