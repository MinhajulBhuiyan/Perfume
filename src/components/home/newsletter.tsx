"use client";

import { useState } from "react";
import { ArrowRight } from "lucide-react";

export function Newsletter() {
  const [done, setDone] = useState(false);
  return (
    <section className="shell grid gap-6 py-20 md:grid-cols-2 md:items-end" aria-labelledby="news">
      <h2 id="news" className="headline text-3xl sm:text-4xl">Hear about new perfumes by email</h2>
      <div>
      <form
        className="flex items-center gap-2 border-b"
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
      </div>
    </section>
  );
}
