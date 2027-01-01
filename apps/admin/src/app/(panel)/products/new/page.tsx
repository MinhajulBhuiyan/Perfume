import type { Metadata } from "next";
import { getProductOptions } from "@perfume/shared/server";
import { requireSession } from "@/lib/session";
import { ProductForm } from "@/components/product-form";

export const metadata: Metadata = { title: "Add product" };

export default async function NewProductPage() {
  await requireSession();
  return (
    <>
      <h1 className="text-2xl font-semibold">Add product</h1>
      <ProductForm options={await getProductOptions()} />
    </>
  );
}
