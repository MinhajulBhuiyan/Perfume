"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import useEmblaCarousel from "embla-carousel-react";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { Bottle } from "@/components/product/bottle";
import { families } from "@/data/products";

export function Families() {
  const [viewport, embla] = useEmblaCarousel({ align: "start", containScroll: "trimSnaps" });
  const [can, setCan] = useState({ prev: false, next: true });
  const update = useCallback(() => {
    if (embla) setCan({ prev: embla.canScrollPrev(), next: embla.canScrollNext() });
  }, [embla]);

  useEffect(() => {
    if (!embla) return;
    embla.on("select", update).on("reInit", update);
    const frame = requestAnimationFrame(update);
    return () => {
      cancelAnimationFrame(frame);
      embla.off("select", update).off("reInit", update);
    };
  }, [embla, update]);

  const arrow = "grid size-12 cursor-pointer place-items-center rounded-full border disabled:cursor-default disabled:opacity-30";

  return (
    <section className="py-24" aria-labelledby="families">
      <div className="shell mb-10 flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-3">Scent families</p>
          <h2 id="families" className="headline text-4xl sm:text-6xl">Find your weather</h2>
        </div>
        <div className="flex gap-2 xl:hidden">
          <button type="button" className={arrow} disabled={!can.prev} onClick={() => embla?.scrollPrev()} aria-label="Previous family">
            <ArrowLeft className="size-4" />
          </button>
          <button type="button" className={arrow} disabled={!can.next} onClick={() => embla?.scrollNext()} aria-label="Next family">
            <ArrowRight className="size-4" />
          </button>
        </div>
      </div>
      <div ref={viewport} className="shell cursor-grab overflow-hidden active:cursor-grabbing">
        <ul className="-ml-4 flex touch-pan-y">
          {families.map((f, i) => (
            <li key={f.name} className="min-w-0 shrink-0 basis-[82%] pl-4 sm:basis-1/2 lg:basis-[36%] xl:basis-1/4">
              <Link href={`/shop?family=${f.name}`} className="group relative block aspect-[3/4] overflow-hidden rounded-t-full bg-stage">
                <span aria-hidden className="absolute inset-0 opacity-45 transition-opacity duration-500 group-hover:opacity-90" style={{ background: `radial-gradient(circle at 50% 38%, ${f.liquid}, transparent 68%)` }} />
                <Bottle shape={f.shape} liquid={f.liquid} name={`${f.name} family`} className="absolute inset-x-[16%] top-[12%] h-[62%] w-[68%] transition-transform duration-700 group-hover:-translate-y-3" />
                <span className="absolute inset-x-5 bottom-5 flex items-end justify-between gap-3">
                  <span>
                    <span className="eyebrow block">0{i + 1}</span>
                    <span className="font-display block text-3xl">{f.name}</span>
                    <span className="text-sm text-muted-foreground">{f.mood}</span>
                  </span>
                  <ArrowUpRight className="size-5 shrink-0" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
