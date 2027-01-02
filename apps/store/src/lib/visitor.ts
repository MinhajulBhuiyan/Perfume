import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";

const scramble = (text: string) => createHash("sha256").update(text).digest("hex").slice(0, 32);

/** The visitor's internet address, scrambled. Vercel writes it in this header itself. Empty when it is not known. */
export async function visitor() {
  const address = (await headers()).get("x-forwarded-for")?.split(",")[0].trim();
  return address ? scramble(`visitor ${address}`) : "";
}

export const scrambled = (kind: string, text: string) => scramble(`${kind} ${text.toLowerCase()}`);
