import "server-only";
import { askInTurn } from "./ask";

/*
  Remembers answers of the database for a short time, so that visitors who look at the same things do not ask it again.
  - Never longer than KEEP, counted from the moment the question was asked. A page needs at most two more rounds of
    questions after it, of 8 seconds each (ask.ts), so what the owner hides is out of the shop within a minute. Next.js's own timed cache
    gives an old answer once more after its time, so it is not used here.
  - An error is never kept: the next visitor asks again. Only answers are kept, never a page, so also no page that misses a part.
  - Visitors who ask the same at the same moment wait for one answer.
  Not for the bag: it reads today's price and stock with productsNow in actions.ts. The answers are shared: do not change them.
*/
const KEEP = 40_000;
const MOST = 300; // answers; the one that was not used for the longest time goes first

const kept = new Map<string, { asked: number; answer: Promise<unknown> }>();

export function remember<A extends unknown[], T>(name: string, ask: (...args: A) => Promise<T>) {
  return (...args: A): Promise<T> => {
    const key = name + JSON.stringify(args);
    const found = kept.get(key);
    kept.delete(key);
    if (found && Date.now() - found.asked < KEEP) {
      kept.set(key, found); // the last in the map is the last used
      return found.answer as Promise<T>;
    }
    const entry = { asked: Date.now(), answer: askInTurn(() => ask(...args)) };
    kept.set(key, entry);
    entry.answer.catch(() => kept.get(key) === entry && kept.delete(key));
    if (kept.size > MOST) kept.delete(kept.keys().next().value!);
    return entry.answer;
  };
}
