import "server-only";
import { unstable_rethrow } from "next/navigation";

// What happens when the database does not answer. Both write a line that starts with [shop] in the server log, with the
// name of the part. An answer that failed is not remembered, so the next visitor gets the whole page again.

const reason = (error: unknown) => (error instanceof Error ? error.message : "unknown error");

/** An extra part of a page: when it cannot be read, the page is shown without it. */
export async function extra<T>(name: string, answer: Promise<T>): Promise<T | undefined> {
  try {
    return await answer;
  } catch (error) {
    unstable_rethrow(error); // what Next.js itself throws
    console.error(`[shop] LEFT OUT: ${name}. Reason: ${reason(error)}`);
  }
}

/** What a page is about: when it cannot be read, the visitor sees "Please try again". Never an empty page. */
export async function main<T>(name: string, answer: Promise<T>): Promise<T> {
  try {
    return await answer;
  } catch (error) {
    unstable_rethrow(error);
    console.error(`[shop] TRY AGAIN SHOWN: ${name}. Reason: ${reason(error)}`);
    throw error;
  }
}
