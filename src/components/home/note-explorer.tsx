"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Photo } from "@/components/product/photo";
import { getProduct } from "@/data/products";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const product = getProduct("amber-vigil")!;
const stages = [
  { key: "top", label: "Top notes", when: "First minutes", text: "The bright opening. It arrives fast and leaves first.", image: "/images/mood/saffron.jpg", alt: "Saffron threads" },
  { key: "heart", label: "Heart notes", when: "After half an hour", text: "The character of the scent, once the opening settles.", image: "/images/mood/floral.jpg", alt: "A rose resting on stone" },
  { key: "base", label: "Base notes", when: "Hours later", text: "What stays on skin and fabric into the evening.", image: "/images/mood/oud.jpg", alt: "Incense smoke rising from a wooden holder" },
] as const;

export function NoteExplorer() {
  const section = useRef<HTMLElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState(0);

  // The page scrolls normally; position only decides which layer is shown.
  const trigger = useRef<ScrollTrigger>(null);
  useGSAP(
    () => {
      trigger.current = ScrollTrigger.create({
        trigger: section.current,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          setActive(Math.min(2, Math.floor(self.progress * 3)));
          gsap.set(bar.current, { scaleX: self.progress });
        },
      });
    },
    { scope: section },
  );

  const jump = (i: number) => {
    const t = trigger.current;
    if (!t) return;
    setActive(i);
    window.scrollTo({ top: t.start + (t.end - t.start) * ((i + 0.5) / 3), behavior: "smooth" });
  };

  const stage = stages[active];

  return (
    <section ref={section} id="notes" aria-labelledby="notes-title" className="relative h-[300svh]">
      <div className="sticky top-0 flex h-svh flex-col overflow-hidden bg-surface">
        <div className="shell relative grid min-h-0 flex-1 grid-rows-[auto_1fr_auto] gap-4 pt-20 pb-6 md:grid-cols-[1fr_1.1fr_1fr] md:grid-rows-1 md:items-center">
          <div>
            <p className="eyebrow mb-3">How {product.name} changes on skin</p>
            <h2 id="notes-title" className="headline text-3xl sm:text-5xl">Top, heart and base</h2>
            <ol className="mt-5 flex gap-2 md:mt-10 md:block">
              {stages.map((s, i) => (
                <li key={s.key} className="flex-1 md:border-t">
                  <button
                    type="button"
                    onClick={() => jump(i)}
                    aria-current={i === active ? "step" : undefined}
                    className={`w-full cursor-pointer border-t py-3 text-left transition-opacity md:border-0 md:py-4 ${i === active ? "border-foreground" : "opacity-45"}`}
                  >
                    <span className="font-display block text-base md:text-2xl">{s.label}</span>
                    <span className="hidden text-sm text-muted-foreground md:block">{s.when}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
          <div className="relative min-h-0 self-stretch md:my-4">
            {stages.map((s, i) => (
              <div key={s.key} aria-hidden={i !== active} className={`absolute inset-0 transition-opacity duration-700 ${i === active ? "opacity-100" : "opacity-0"}`}>
                <Photo src={s.image} alt={s.alt} sizes="(min-width: 768px) 36vw, 100vw" className="h-full w-full" />
              </div>
            ))}
          </div>
          <div aria-live="polite">
            <ul key={stage.key} className="animate-in fade-in slide-in-from-bottom-6 duration-700">
              {product.notes[stage.key].map((n) => (
                <li key={n} className="headline text-3xl sm:text-5xl md:mb-3">{n}</li>
              ))}
            </ul>
            <p className="mt-3 max-w-xs text-sm text-muted-foreground">{stage.text}</p>
            <Link href={`/product/${product.slug}`} className="btn btn-line mt-5">Discover {product.name}</Link>
          </div>
        </div>
        <div className="h-px bg-border">
          <span ref={bar} className="block h-px origin-left scale-x-0 bg-highlight" />
        </div>
      </div>
    </section>
  );
}
