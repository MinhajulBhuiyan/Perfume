import "server-only";
import { connection } from "next/server";
import { storePhotos } from "@perfume/shared";

const clean = (url: string) => url.replace(/\/$/, "");

/** Is a store answering there? Asks for one photo, which is quick even before any page has compiled. */
async function isRunning(url: string) {
  try {
    const res = await fetch(url + storePhotos.bottle[0], { method: "HEAD", cache: "no-store", signal: AbortSignal.timeout(1000) });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Where the panel loads store photos from (photo links are used as they are).
 * On your computer: LOCAL_STORE_URL while that store is running, otherwise STORE_URL.
 * On Vercel: always STORE_URL.
 */
export async function storeUrl() {
  await connection(); // check on each visit, never while building
  const local = process.env.VERCEL ? "" : clean(process.env.LOCAL_STORE_URL ?? "");
  if (local && (await isRunning(local))) return local;
  return clean(process.env.STORE_URL || "http://localhost:3000");
}
