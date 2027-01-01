import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { adminCatalog } from "@perfume/shared/server";
import { requireSession } from "@/lib/session";
import { storeUrl } from "@/lib/photos";
import { ProductForm } from "@/components/product-form";

export const metadata: Metadata = { title: "Edit product" };

export default async function EditProductPage({ params }: PageProps<"/products/[id]">) {
  await requireSession();
  const { id } = await params;
  const product = (await adminCatalog.list()).products.find((p) => p.id === id);
  if (!product) notFound();
  return (
    <>
      <h1 className="text-2xl font-semibold">Edit {product.name}</h1>
      <ProductForm key={product.id} product={product} storeUrl={await storeUrl()} />
    </>
  );
}
