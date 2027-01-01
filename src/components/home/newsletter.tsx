"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";

export function Newsletter() {
  const [done, setDone] = useState(false);
  return (
    <section className="shell py-24 text-center" aria-labelledby="news">
      <h2 id="news" className="headline text-4xl sm:text-5xl">Letters about new scents</h2>
      <form
        className="mx-auto mt-8 flex max-w-md items-center gap-2 border-b"
        onSubmit={(e) => { e.preventDefault(); setDone(true); e.currentTarget.reset(); }}
      >
        <input type="email" required placeholder="Your email address" aria-label="Email address" className="min-w-0 flex-1 bg-transparent py-4 outline-none placeholder:text-muted-foreground" />
        <button type="submit" aria-label="Sign up" className="grid size-11 cursor-pointer place-items-center">
          <ArrowRight className="size-5" />
        </button>
      </form>
      <p className="mt-3 text-sm text-muted-foreground" role="status">
        {done ? "Thank you. In this prototype, your address is not saved or sent." : "Occasional emails. Unsubscribe at any time."}
      </p>
    </section>
  );
}
