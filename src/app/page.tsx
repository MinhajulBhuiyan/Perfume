import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Hero } from "@/components/home/hero";
import { Families } from "@/components/home/families";
import { NoteExplorer } from "@/components/home/note-explorer";
import { ScentFinder } from "@/components/home/scent-finder";
import { Newsletter } from "@/components/home/newsletter";
import { Reveal } from "@/components/home/reveal";
import { ProductCard } from "@/components/product/product-card";
import { Bottle } from "@/components/product/bottle";
import { products } from "@/data/products";

export default function Home() {
  const [lead, ...others] = products.filter((p) => p.bestSeller);
  const newest = [...products].sort((a, b) => b.addedOrder - a.addedOrder).slice(0, 4);

  return (
    <>
      <Hero />
      <Families />

      <section className="shell pb-24" aria-labelledby="best">
        <div className="mb-10 flex items-end justify-between gap-4">
          <h2 id="best" className="headline text-4xl sm:text-6xl">Best sellers</h2>
          <Link href="/shop" className="flex items-center gap-2 text-sm whitespace-nowrap underline-offset-4 hover:underline">
            View all <ArrowRight className="size-4" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4">
          <Reveal className="col-span-2 lg:row-span-2">
            <ProductCard product={lead} large />
          </Reveal>
          {others.slice(0, 2).map((p, i) => (
            <Reveal key={p.slug} delay={i * 0.1}>
              <ProductCard product={p} />
            </Reveal>
          ))}
          <Reveal className="col-span-2">
            <div className="flex h-full min-h-64 flex-col justify-between border p-7">
              <p className="headline text-3xl italic sm:text-4xl">“A scent should change as your day does.”</p>
              <p className="eyebrow">Our idea of perfume</p>
            </div>
          </Reveal>
        </div>
      </section>

      <NoteExplorer />
      <ScentFinder />

      <section className="shell pb-8" aria-labelledby="new">
        <h2 id="new" className="headline mb-10 text-4xl sm:text-6xl">New arrivals</h2>
        <div className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4">
          {newest.map((p, i) => (
            <Reveal key={p.slug} delay={i * 0.08} className={i % 2 ? "lg:mt-16" : "lg:self-start"}>
              <ProductCard product={p} />
            </Reveal>
          ))}
        </div>
      </section>

      <section className="shell grid items-center gap-10 py-24 md:grid-cols-2" aria-labelledby="story">
        <Reveal className="rounded-t-full bg-stage px-16 pt-16 pb-6">
          <Bottle shape="orb" liquid="#c09a4a" className="mx-auto w-full max-w-sm" />
        </Reveal>
        <Reveal>
          <p className="eyebrow mb-4">The house</p>
          <h2 id="story" className="headline text-4xl sm:text-6xl">Made to be noticed up close</h2>
          <p className="mt-6 max-w-md text-muted-foreground">
            This space will tell the company’s story: where it began, how its perfumes are chosen and what
            makes them different. We will write it with them once the design is approved.
          </p>
        </Reveal>
      </section>

      <section className="border-y bg-surface" aria-labelledby="trade">
        <div className="shell flex flex-col items-start justify-between gap-8 py-16 md:flex-row md:items-center">
          <div>
            <p className="eyebrow mb-3">For retailers</p>
            <h2 id="trade" className="headline text-4xl sm:text-5xl">Wholesale, without the back and forth</h2>
            <p className="mt-4 max-w-lg text-muted-foreground">Trade enquiries and a quick-order table are planned for the next stage.</p>
          </div>
          <dl className="grid w-full max-w-sm text-sm">
            {[["Quick order", "Add many lines at once"], ["Trade pricing", "For approved buyers"], ["Reorder", "Repeat a past order"]].map(([a, b]) => (
              <div key={a} className="flex justify-between gap-4 border-b py-3">
                <dt className="font-display text-lg">{a}</dt>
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
