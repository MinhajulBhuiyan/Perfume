import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getChoices, getProductForm, getProductOptions } from "@perfume/shared/server";
import { requireSession } from "@/lib/session";
import { ProductForm } from "@/components/product-form";

export const metadata: Metadata = { title: "Edit product" };

export default async function EditProductPage({ params }: PageProps<"/products/[id]">) {
  await requireSession();
  const { id } = await params;
  const [product, options, brandChoices] = await Promise.all([getProductForm(id), getProductOptions(), getChoices("brands")]);
  if (!product) notFound();
  return (
    <>
      <h1 className="text-2xl font-semibold">Edit {product.values.name}</h1>
      <ProductForm key={id} id={id} product={product} options={options} brandChoices={brandChoices} />
    </>
  );
}
