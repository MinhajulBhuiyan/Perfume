// One password, one signed cookie. Every page and every write calls requireSession().
import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

const NAME = "operator";
const HOURS = 8;

const password = () => process.env.ADMIN_PASSWORD ?? "";
const secret = () => process.env.SESSION_SECRET ?? "";

/** Login is impossible until both are set. */
export const loginReady = () => password() !== "" && secret().length >= 32;

const same = (a: string, b: string) => {
  const hash = (v: string) => createHash("sha256").update(v).digest();
  return timingSafeEqual(hash(a), hash(b));
};

// The password is part of the signature, so changing it ends every session.
const sign = (expires: number) => createHmac("sha256", secret()).update(`${expires}\n${password()}`).digest("base64url");

export const passwordMatches = (attempt: string) => loginReady() && same(attempt, password());

export async function startSession() {
  const expires = Date.now() + HOURS * 3600_000;
  (await cookies()).set(NAME, `${expires}.${sign(expires)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: (await headers()).get("x-forwarded-proto") === "https",
    path: "/",
    maxAge: HOURS * 3600,
  });
}

export const endSession = async () => void (await cookies()).delete(NAME);

export async function hasSession() {
  const [expires, signature] = ((await cookies()).get(NAME)?.value ?? "").split(".");
  return loginReady() && Number(expires) > Date.now() && !!signature && same(signature, sign(Number(expires)));
}

export async function requireSession() {
  if (!(await hasSession())) redirect("/login");
}
