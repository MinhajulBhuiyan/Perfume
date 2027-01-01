import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Hero } from "@/components/home/hero";
import { Families } from "@/components/home/families";
import { NoteExplorer } from "@/components/home/note-explorer";
import { ScentFinder } from "@/components/home/scent-finder";
import { Newsletter } from "@/components/home/newsletter";
import { Reveal } from "@/components/home/reveal";
import { ProductCard } from "@/components/product/product-card";
import { BuyBox } from "@/components/product/buy-box";
import { Photo, ProductPhoto } from "@/components/product/photo";
import { getProduct, products } from "@/data/products";

const features = [getProduct("amber-vigil")!, getProduct("jasmine-atlas")!];

export default function Home() {
  const rest = products.filter((p) => !features.includes(p)).sort((a, b) => b.addedOrder - a.addedOrder).slice(0, 4);

  return (
    <>
      <Hero />
      <Families />

      {features.map((p, i) => (
        <section key={p.slug} aria-labelledby={p.slug} className="grid bg-surface md:grid-cols-2">
          <Link href={`/product/${p.slug}`} aria-label={p.name} className={`group ${i % 2 ? "md:order-2" : ""}`}>
            <ProductPhoto product={p} sizes="(min-width: 768px) 50vw, 100vw" className="h-[70svh] md:h-full md:min-h-[38rem]" imageClassName="group-hover:scale-[1.03]" />
          </Link>
          <Reveal className="flex items-center justify-center px-5 py-14 md:px-12 lg:px-20">
            <div className="w-full max-w-md">
              <h2 id={p.slug} className="headline text-5xl lg:text-6xl">{p.name}</h2>
              <p className="mt-3 text-lg text-highlight">{p.line}</p>
              <p className="mt-5 text-muted-foreground">{p.description}</p>
              <dl className="my-8 border-t text-sm">
                {(["top", "heart", "base"] as const).map((k) => (
                  <div key={k} className="grid grid-cols-[5rem_1fr] border-b py-3">
                    <dt className="capitalize text-muted-foreground">{k}</dt>
                    <dd>{p.notes[k].join(", ")}</dd>
                  </div>
                ))}
              </dl>
              <BuyBox product={p} />
              <Link href={`/product/${p.slug}`} className="mt-4 inline-block text-sm underline underline-offset-4">Full details</Link>
            </div>
          </Reveal>
        </section>
      ))}

      <NoteExplorer />

      <section className="shell pt-20 md:pt-28" aria-labelledby="more">
        <div className="mb-8 flex items-end justify-between gap-4">
          <h2 id="more" className="headline text-4xl sm:text-5xl">Newest perfumes</h2>
          <Link href="/shop" className="flex items-center gap-2 text-sm whitespace-nowrap underline-offset-4 hover:underline">
            View all <ArrowRight className="size-4" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-10 lg:grid-cols-4">
          {rest.map((p, i) => (
            <Reveal key={p.slug} delay={i * 0.08}>
              <ProductCard product={p} />
            </Reveal>
          ))}
        </div>
      </section>

      <ScentFinder />

      <section className="grid bg-surface md:grid-cols-[1fr_1.4fr]" aria-labelledby="trade">
        <Photo src="/images/mood/stones.jpg" alt="" sizes="(min-width: 768px) 42vw, 100vw" className="h-64 md:h-auto md:min-h-[26rem]" imageClassName="object-[50%_80%]" />
        <div className="self-center px-5 py-14 md:px-12 lg:px-20">
          <h2 id="trade" className="headline text-4xl sm:text-5xl">Wholesale for retailers</h2>
          <p className="mt-4 max-w-lg text-muted-foreground">Trade enquiries and a quick-order table are planned for the next stage.</p>
          <dl className="mt-8 max-w-lg text-sm">
            {[["Quick order", "Add many lines at once"], ["Trade pricing", "For approved buyers"], ["Reorder", "Repeat a past order"]].map(([a, b]) => (
              <div key={a} className="flex justify-between gap-4 border-t py-3">
                <dt className="font-medium">{a}</dt>
                <dd className="text-muted-foreground">{b}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <Newsletter />
    </>
  );
}
