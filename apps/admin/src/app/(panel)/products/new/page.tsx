import type { Metadata } from "next";
import { getChoices, getProductOptions } from "@perfume/shared/server";
import { requireSession } from "@/lib/session";
import { ProductForm } from "@/components/product-form";

export const metadata: Metadata = { title: "Add product" };

export default async function NewProductPage() {
  await requireSession();
  const [options, brandChoices] = await Promise.all([getProductOptions(), getChoices("brands")]);
  return (
    <>
      <h1 className="text-2xl font-semibold">Add product</h1>
      <ProductForm options={options} brandChoices={brandChoices} />
    </>
  );
}
