import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Hero } from "@/components/home/hero";
import { Orvel } from "@/components/orvel/orvel-section";
import { Families } from "@/components/home/families";
import { NoteExplorer } from "@/components/home/note-explorer";
import { ScentFinder } from "@/components/home/scent-finder";
import { Newsletter } from "@/components/home/newsletter";
import { Reveal } from "@/components/home/reveal";
import { ProductCard } from "@/components/product/product-card";
import { BuyBox } from "@/components/product/buy-box";
import { Photo, ProductPhoto } from "@/components/product/photo";
import { standIns } from "@/data/products";
import { getCatalog } from "@/lib/catalog";

export default async function Home() {
  const { products } = await getCatalog();
  const features = standIns(products, ["amber-vigil", "jasmine-atlas"]);
  const rest = products.filter((p) => !features.includes(p)).sort((a, b) => b.addedOrder - a.addedOrder).slice(0, 4);

  return (
    <>
      <Hero />
      <Orvel />
      <Families />

      {features.map((p, i) => (
        <section key={p.slug} aria-labelledby={p.slug} className="grid md:grid-cols-2">
          <Link href={`/product/${p.slug}`} aria-label={p.name} className={`group ${i % 2 ? "md:order-2" : ""}`}>
            <ProductPhoto contain product={p} sizes="(min-width: 768px) 50vw, 100vw" className="h-[70svh] md:h-full md:min-h-[38rem]" imageClassName="group-hover:scale-[1.03]" />
          </Link>
          <Reveal className="section-pad flex items-center justify-center px-5 md:px-12 lg:px-20">
            <div className="w-full max-w-md">
              <h2 id={p.slug} className="type-h2">{p.name}</h2>
              <p className="mt-3 text-primary">{p.line}</p>
              <p className="mt-5 text-muted-foreground">{p.description}</p>
              <dl className="type-small my-8 border-t">
                {(["top", "heart", "base"] as const).map((k) => (
                  <div key={k} className="grid grid-cols-[5.5rem_1fr] gap-2 border-b py-3">
                    <dt className="type-label text-muted-foreground">{k}</dt>
                    <dd>{p.notes[k].join(", ")}</dd>
                  </div>
                ))}
              </dl>
              <BuyBox product={p} />
              <Link href={`/product/${p.slug}`} className="type-label mt-6 inline-block underline underline-offset-4">Full details</Link>
            </div>
          </Reveal>
        </section>
      ))}

      <NoteExplorer />

      {rest.length > 0 && (
        <section className="shell section-pad !pb-0" aria-labelledby="more">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <h2 id="more" className="type-h2">Newest perfumes</h2>
            <Link href="/shop" className="link type-label flex items-center gap-2 whitespace-nowrap">
              View all <ArrowRight className="size-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4">
            {rest.map((p, i) => (
              <Reveal key={p.slug} delay={i * 0.08}>
                <ProductCard product={p} />
              </Reveal>
            ))}
          </div>
        </section>
      )}

      <ScentFinder />

      <section className="grid bg-blush md:grid-cols-[1fr_1.4fr]" aria-labelledby="trade">
        <Photo src="/images/mood/stones.jpg" alt="" sizes="(min-width: 768px) 42vw, 100vw" className="h-64 md:h-auto md:min-h-[26rem]" imageClassName="photo-warm object-[50%_80%]" />
        <Reveal className="section-pad self-center px-5 md:px-12 lg:px-20">
          <h2 id="trade" className="type-h2">Wholesale for retailers</h2>
          <p className="mt-4 max-w-lg text-muted-foreground">Trade enquiries and a quick-order table are planned for the next stage.</p>
          <dl className="type-small mt-8 max-w-lg">
            {[["Quick order", "Add many lines at once"], ["Trade pricing", "For approved buyers"], ["Reorder", "Repeat a past order"]].map(([a, b]) => (
              <div key={a} className="flex justify-between gap-4 border-t border-foreground/20 py-3">
                <dt className="font-medium">{a}</dt>
                <dd className="text-muted-foreground">{b}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </section>

      <Newsletter />
    </>
  );
}
