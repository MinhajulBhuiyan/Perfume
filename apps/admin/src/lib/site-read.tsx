import "server-only";
import { NotReady } from "@perfume/shared/server";

/** What was read, or what the page shows instead. file: the migration that the page needs. */
export async function readOr<T>(answer: Promise<T>, file = "0014_website.sql"): Promise<{ data: T; instead?: undefined } | { data?: undefined; instead: React.ReactNode }> {
  try {
    return { data: await answer };
  } catch (error) {
    if (error instanceof NotReady) return { instead: <p className="card mt-6 max-w-3xl p-6">This part is not ready yet. The database still needs the file {file}. The shop works as before.</p> };
    console.error("Database read failed:", error instanceof Error ? error.message : "");
    return { instead: <p role="alert" className="card mt-6 max-w-3xl p-6 text-danger">The database could not be reached. Reload to try again.</p> };
  }
}
