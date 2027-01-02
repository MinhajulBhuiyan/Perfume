// The two keys of a customer's login. httpOnly: scripts in the browser cannot read them. Used by src/proxy.ts too.
import type { Session } from "@perfume/shared/account-auth";

export const ACCESS = "account"; // works for an hour
export const REFRESH = "account_renew"; // gets a new pair
const DAYS = 30;

export const cookiesOf = ({ access, refresh }: Session, https: boolean) =>
  [[ACCESS, access], [REFRESH, refresh]].map(([name, value]) => ({ name, value, httpOnly: true, sameSite: "lax" as const, secure: https, path: "/", maxAge: DAYS * 86_400 }));

/** Still good for a minute? Only to know when to get a new one: the database checks the login itself. */
export function fresh(access?: string) {
  try {
    const { exp } = JSON.parse(atob(access!.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))) as { exp: number };
    return exp * 1000 > Date.now() + 60_000;
  } catch {
    return false;
  }
}
