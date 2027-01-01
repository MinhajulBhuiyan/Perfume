import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import { storeFind, storeLists, type Query } from "@perfume/shared/server";

/** Read per request, never at build time. */
export async function findProducts(query: Query) {
  await connection();
  return storeFind(query);
}

export const getLists = cache(async () => {
  await connection();
  return storeLists();
});

const PER_WORD = 8; // the ovals are laid out in groups of eight

/** The words of the oval section and the newest products of each. A word needs two products, one for each side. */
export async function getOrvelGroups() {
  const { orvel } = await getLists();
  const groups = await Promise.all([
    findProducts({ hasFamily: true, sort: "newest", perPage: PER_WORD }),
    ...orvel.map((family) => findProducts({ families: [family], sort: "newest", perPage: PER_WORD })),
  ]);
  return groups.map(({ products }, i) => ({ word: i ? orvel[i - 1] : "New In", products })).filter((g) => g.products.length > 1);
}
