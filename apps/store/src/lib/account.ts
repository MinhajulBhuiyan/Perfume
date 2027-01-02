import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import type { Session } from "@perfume/shared/account-auth";
import { myAccount } from "@perfume/shared/server";
import { askInTurn } from "./ask";
import { getCheckout } from "./catalog";
import { ACCESS, cookiesOf, REFRESH } from "./login-cookies";
import { main } from "./parts";

// The customer who is logged in. What belongs to one customer is never put in the shop's memory (lib/memory.ts).

export const loginToken = async () => (await cookies()).get(ACCESS)?.value;

export async function startLogin(session: Session) {
  const https = (await headers()).get("x-forwarded-proto") === "https";
  const jar = await cookies();
  for (const cookie of cookiesOf(session, https)) jar.set(cookie);
}

export async function endLogin() {
  const jar = await cookies();
  for (const name of [ACCESS, REFRESH]) jar.delete(name);
}

/** Nothing for a guest, and when the login is over. */
export const getAccount = cache(async () => {
  const token = await loginToken();
  const account = token ? await askInTurn(() => myAccount(token)) : undefined;
  return token && account ? { token, account } : undefined;
});

/** Without accounts, these pages do not exist. */
export async function accountsOpen() {
  if (!(await main("account, is it open", getCheckout())).accounts) notFound();
}

/** Every page of an account starts with this. */
export async function requireAccount() {
  await accountsOpen();
  return (await main("account", getAccount())) ?? redirect("/account/login");
}
