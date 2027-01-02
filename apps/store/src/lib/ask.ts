import "server-only";

/*
  How the shop asks the database, so that a slow moment does not break a page:
  - A few questions at a time. Many at once make each other slow, and Supabase stops a visitor's question after 3 seconds.
  - A question that was stopped, or did not get through, is asked once more after a short wait.
  - After LIMIT it is over, with the waiting and the second time included.
*/
const AT_ONCE = 3;
const LIMIT = 8_000;
const PAUSE = 400;

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** A mistake in the question, or no permission: asking again gives the same. An "abort" has already used up all the time. */
const final = (error: unknown) => {
  const { code = "", message = "" } = error as { code?: string; message?: string };
  return /^(22|23|42|PGRST[1-3])/.test(code) || /abort/i.test(message);
};

/** Asks, and once more when the database stopped the question or could not be reached. */
export async function askTwice<T>(question: () => Promise<T>): Promise<T> {
  try {
    return await question();
  } catch (error) {
    if (final(error)) throw error;
    await wait(PAUSE);
    return question();
  }
}

let busy = 0;
const queue: (() => void)[] = [];

/** The same, in turn: at most AT_ONCE questions of this server are with the database at the same time. */
export async function askInTurn<T>(question: () => Promise<T>): Promise<T> {
  let late = false;
  const turn = async () => {
    if (busy >= AT_ONCE) await new Promise<void>((next) => queue.push(next));
    else busy++;
    try {
      if (late) throw new Error("not asked any more");
      return await askTwice(question);
    } finally {
      const next = queue.shift();
      if (next) next(); // its place goes to the one that waits the longest
      else busy--;
    }
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const over = new Promise<never>((_, stop) => {
    timer = setTimeout(() => {
      late = true;
      stop(new Error(`no answer from the database within ${LIMIT / 1000} seconds`));
    }, LIMIT);
  });
  return Promise.race([turn(), over]).finally(() => clearTimeout(timer));
}
