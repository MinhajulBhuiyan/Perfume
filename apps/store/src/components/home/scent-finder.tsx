"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ProductCard } from "@/components/product/product-card";
import type { Family } from "@/data/products";
import { useCatalog } from "@/components/catalog";
import { Reveal } from "./reveal";

type Answer = { label: string; hint: string; scores: Family[] };

const questions: { title: string; answers: Answer[] }[] = [
  {
    title: "Where would you rather be?",
    answers: [
      { label: "A lamp-lit room", hint: "Warm and enclosed", scores: ["Oud"] },
      { label: "A garden in June", hint: "Soft and open", scores: ["Floral"] },
      { label: "A forest path", hint: "Dry and quiet", scores: ["Woody"] },
      { label: "A windy coast", hint: "Bright and cool", scores: ["Fresh"] },
    ],
  },
  {
    title: "When will you wear it?",
    answers: [
      { label: "Every day", hint: "Easy and light", scores: ["Fresh", "Woody"] },
      { label: "Evenings out", hint: "Rich and lasting", scores: ["Oud"] },
      { label: "Celebrations", hint: "Generous", scores: ["Floral", "Oud"] },
      { label: "Work", hint: "Close to the skin", scores: ["Woody", "Fresh"] },
    ],
  },
  {
    title: "Pick a material",
    answers: [
      { label: "Velvet", hint: "Deep", scores: ["Oud"] },
      { label: "Silk", hint: "Smooth", scores: ["Floral"] },
      { label: "Linen", hint: "Crisp", scores: ["Fresh"] },
      { label: "Suede", hint: "Textured", scores: ["Woody"] },
    ],
  },
];

export function ScentFinder() {
  const { products } = useCatalog();
  const [open, setOpen] = useState(false);
  const [picks, setPicks] = useState<Answer[]>([]);
  const question = questions[picks.length];
  const score = (f: Family) => picks.reduce((n, a) => n + (a.scores.includes(f) ? 1 : 0), 0);
  // Ties go to the first answer's family.
  const matches = [...products]
    .sort((a, b) => score(b.family) - score(a.family) || Number(picks[0]?.scores.includes(b.family)) - Number(picks[0]?.scores.includes(a.family)))
    .slice(0, 2);

  if (!products.length) return null;

  return (
    <section className="shell section-pad">
      <Reveal className="grid gap-6 border-y py-12 md:grid-cols-[1.5fr_1fr] md:items-center md:py-16">
        <h2 className="type-h2">Not sure where to start?</h2>
        <div>
          <p className="max-w-sm text-muted-foreground">Answer three questions and we will suggest two perfumes.</p>
        <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (v) setPicks([]); }}>
          <DialogTrigger className="btn btn-solid mt-8">
            Find your scent <ArrowRight className="size-4" />
          </DialogTrigger>
          <DialogContent className="max-h-[90dvh] overflow-y-auto border bg-background p-6 sm:max-w-2xl sm:p-10 [&>*]:min-w-0">
            <p className="eyebrow">{question ? `Question ${picks.length + 1} of ${questions.length}` : "Your matches"}</p>
            <DialogTitle className="type-h2 pr-10">{question?.title ?? "Start with these two"}</DialogTitle>
            <DialogDescription className="sr-only">Scent finder</DialogDescription>
            {question ? (
              <div key={picks.length} className="grid animate-in grid-cols-1 gap-3 min-[420px]:grid-cols-2 fade-in slide-in-from-right-4 duration-500">
                {question.answers.map((a) => (
                  <button key={a.label} type="button" onClick={() => setPicks([...picks, a])} className="min-h-24 cursor-pointer rounded-2xl border p-5 text-left transition-colors hover:border-primary hover:bg-blush sm:min-h-32">
                    <span className="type-h3 block">{a.label}</span>
                    <span className="type-small text-muted-foreground">{a.hint}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:gap-4" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setOpen(false); }}>
                {matches.map((p) => <ProductCard key={p.slug} product={p} />)}
              </div>
            )}
            {picks.length > 0 && (
              <button type="button" onClick={() => setPicks(picks.slice(0, -1))} className="type-label cursor-pointer justify-self-start underline underline-offset-4">
                Back
              </button>
            )}
          </DialogContent>
        </Dialog>
        </div>
      </Reveal>
    </section>
  );
}
