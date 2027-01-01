import Link from "next/link";
import { Photo } from "@/components/product/photo";
import { families, familyImage } from "@/data/products";
import { Reveal } from "./reveal";

export function Families() {
  return (
    <section className="shell section-pad" aria-labelledby="families">
      <Reveal>
        <h2 id="families" className="type-h2 mb-12 text-center">Shop by scent family</h2>
      </Reveal>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-8 lg:grid-cols-4">
        {families.map((f, i) => (
          <li key={f.name}>
            <Reveal delay={i * 0.08}>
            <Link href={`/shop?family=${f.name}`} className="group block text-center">
              <Photo src={familyImage(f.name)} alt="" sizes="(min-width: 1024px) 50vw, 100vw" className="aspect-[3/4] rounded-[50%]" imageClassName={`photo-warm ${f.name === "Fresh" ? "origin-bottom scale-[1.7] group-hover:scale-[1.76]" : "group-hover:scale-[1.05]"}`} />
              <span className="type-h3 mt-4 block"><span className="link">{f.name}</span></span>
              <span className="type-small block text-muted-foreground">{f.mood}</span>
            </Link>
            </Reveal>
          </li>
        ))}
      </ul>
    </section>
  );
}
