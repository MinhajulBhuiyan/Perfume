"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Reveal } from "./reveal";

export function Newsletter() {
  const [done, setDone] = useState(false);
  return (
    <section className="shell section-pad" aria-labelledby="news">
      <Reveal className="grid gap-8 md:grid-cols-2 md:items-center">
      <h2 id="news" className="type-h2">Hear about new perfumes by email</h2>
      <div>
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => { e.preventDefault(); setDone(true); e.currentTarget.reset(); }}
      >
        <input type="email" required placeholder="Your email address" aria-label="Email address" className="field min-w-0 flex-1" />
        <button type="submit" aria-label="Sign up" className="btn btn-solid size-12 shrink-0 !p-0">
          <ArrowRight className="size-5" />
        </button>
      </form>
      <p className="type-small mt-3 text-muted-foreground" role="status">
        {done ? "Thank you. In this prototype, your address is not saved or sent." : "Occasional emails. Unsubscribe at any time."}
      </p>
      </div>
      </Reveal>
    </section>
  );
}
