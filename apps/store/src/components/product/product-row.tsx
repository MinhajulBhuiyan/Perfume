import type { Product } from "@/data/products";
import { ProductCard } from "./product-card";

/** A heading with up to four products under it, as on the home page. Nothing when there are none. */
export function ProductRow({ id, title, products }: { id: string; title: string; products: Product[] }) {
  if (!products.length) return null;
  return (
    <section className="shell mt-10 md:mt-14" aria-labelledby={id}>
      <h2 id={id} className="type-section mb-5 text-center md:mb-7">{title}</h2>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
        {products.map((p) => <li key={p.slug}><ProductCard product={p} /></li>)}
      </ul>
    </section>
  );
}
