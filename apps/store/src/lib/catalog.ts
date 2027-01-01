import "server-only";
import { connection } from "next/server";
import { storeCatalog } from "@perfume/shared/server";

/** The visible products, read per request (and kept briefly), never at build time. */
export async function getCatalog() {
  await connection();
  return storeCatalog();
}
