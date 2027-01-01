import Link from "next/link";
import { Photo } from "@/components/product/photo";
import { families, familyImage } from "@/data/products";

export function Families() {
  return (
    <section className="shell py-20 md:py-28" aria-labelledby="families">
      <h2 id="families" className="headline mb-8 text-4xl sm:text-5xl">Shop by scent family</h2>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-8 lg:grid-cols-4">
        {families.map((f) => (
          <li key={f.name}>
            <Link href={`/shop?family=${f.name}`} className="group block">
              <Photo src={familyImage(f.name)} alt="" sizes="(min-width: 1024px) 25vw, 50vw" className="aspect-square" imageClassName="group-hover:scale-[1.05]" />
              <span className="font-display mt-3 block text-2xl underline-offset-4 group-hover:underline">{f.name}</span>
              <span className="block text-sm text-muted-foreground">{f.mood}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
