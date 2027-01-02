import type { Product } from "@/data/products";
import { ProductCard } from "./product-card";

/** A heading with up to four products under it. Nothing when there are none. */
export function ProductRow({ id, title, products }: { id: string; title: string; products: Product[] }) {
  if (!products.length) return null;
  return (
    <section className="shell section-pad !pb-0 last:!pb-16 md:last:!pb-24" aria-labelledby={id}>
      <h2 id={id} className="type-h2 mb-10">{title}</h2>
      <div className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4">
        {products.map((p) => <ProductCard key={p.slug} product={p} section={id} />)}
      </div>
    </section>
  );
}
