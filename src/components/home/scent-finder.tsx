"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ProductCard } from "@/components/product/product-card";
import { products, type Family } from "@/data/products";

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
  const [open, setOpen] = useState(false);
  const [picks, setPicks] = useState<Answer[]>([]);
  const question = questions[picks.length];
  const score = (f: Family) => picks.reduce((n, a) => n + (a.scores.includes(f) ? 1 : 0), 0);
  // Ties go to the first answer's family.
  const matches = [...products]
    .sort((a, b) => score(b.family) - score(a.family) || Number(picks[0]?.scores.includes(b.family)) - Number(picks[0]?.scores.includes(a.family)))
    .slice(0, 2);

  return (
    <section className="shell py-24">
      <div className="relative overflow-hidden rounded-3xl bg-primary px-6 py-16 text-center text-primary-foreground sm:py-24">
        <div aria-hidden className="pointer-events-none absolute -top-24 left-1/2 size-96 -translate-x-1/2 rounded-full border border-current opacity-20" />
        <div aria-hidden className="pointer-events-none absolute -top-40 left-1/2 size-[36rem] -translate-x-1/2 rounded-full border border-current opacity-10" />
        <p className="text-xs tracking-[0.28em] uppercase opacity-80">Scent finder</p>
        <h2 className="headline mx-auto mt-4 max-w-2xl text-4xl sm:text-6xl">Three questions, no jargon</h2>
        <p className="mx-auto mt-4 max-w-md opacity-85">Tell us a little about your taste and we will suggest two perfumes.</p>
        <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (v) setPicks([]); }}>
          <DialogTrigger className="btn mt-8 bg-primary-foreground text-primary">
            Start <ArrowRight className="size-4" />
          </DialogTrigger>
          <DialogContent className="max-h-[90dvh] overflow-y-auto border bg-background p-6 sm:max-w-2xl sm:p-10">
            <p className="eyebrow">{question ? `Question ${picks.length + 1} of ${questions.length}` : "Your matches"}</p>
            <DialogTitle className="headline text-3xl sm:text-4xl">{question?.title ?? "Start with these two"}</DialogTitle>
            <DialogDescription className="sr-only">Scent finder</DialogDescription>
            {question ? (
              <div key={picks.length} className="grid animate-in grid-cols-2 gap-3 fade-in slide-in-from-right-4 duration-500">
                {question.answers.map((a) => (
                  <button key={a.label} type="button" onClick={() => setPicks([...picks, a])} className="min-h-32 cursor-pointer rounded-2xl border bg-surface p-4 text-left transition-colors hover:border-highlight">
                    <span className="font-display block text-xl">{a.label}</span>
                    <span className="text-sm text-muted-foreground">{a.hint}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setOpen(false); }}>
                {matches.map((p) => <ProductCard key={p.slug} product={p} />)}
              </div>
            )}
            {picks.length > 0 && (
              <button type="button" onClick={() => setPicks(picks.slice(0, -1))} className="cursor-pointer justify-self-start text-sm underline underline-offset-4">
                Back
              </button>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </section>
  );
}
