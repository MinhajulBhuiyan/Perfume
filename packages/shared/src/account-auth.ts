// The login server of Supabase, asked with the public key. Server only. The answers hold the keys of a customer's login:
// they go into cookies that scripts in the browser cannot read, and never into a page or a log.

export type Session = { access: string; refresh: string };
/** code: Supabase's own word for what is wrong, such as "invalid_credentials". Empty when it did not answer. */
export class AuthError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

async function ask(path: string, body: object, { token, method = "POST" }: { token?: string; method?: string } = {}) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL or SUPABASE_PUBLISHABLE_KEY is missing from .env.local");
  const answer = await fetch(`${url}/auth/v1/${path}`, {
    method,
    headers: { apikey: key, "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  const data = await answer.json().catch(() => ({}));
  if (answer.ok) return data as Record<string, unknown>;
  throw new AuthError(String(data.error_code ?? (answer.status < 500 ? "refused" : "")), String(data.msg ?? `status ${answer.status}`));
}

const session = (data: Record<string, unknown>): Session => {
  if (typeof data.access_token !== "string" || typeof data.refresh_token !== "string") throw new AuthError("", "the answer has no login");
  return { access: data.access_token, refresh: data.refresh_token };
};

export const logIn = async (email: string, password: string) => session(await ask("token?grant_type=password", { email, password }));
export const renew = async (refresh: string) => session(await ask("token?grant_type=refresh_token", { refresh_token: refresh }));
/** Ends this login, or every other one of the same customer. */
export const logOut = async (token: string, scope: "local" | "others") => void (await ask(`logout?scope=${scope}`, {}, { token }));
export const setPassword = async (token: string, password: string) => void (await ask("user", { password }, { token, method: "PUT" }));
/** The link in an email. It works once, and proves that the address is theirs. */
export const openLink = async (type: "email" | "recovery", token_hash: string) => session(await ask("verify", { type, token_hash }));
export const sendReset = async (email: string) => void (await ask("recover", { email }));
const nobodys = () => `aA1!${Buffer.from(crypto.getRandomValues(new Uint8Array(40))).toString("base64url")}`;
/** Nobody knows the password any more: only a link in an email opens the account. */
export const lockPassword = (token: string) => setPassword(token, nobodys());
/** Sends the first email. The customer chooses a password after opening the link; until then it is one that nobody knows. */
export const register = async (email: string, name: string) => void (await ask("signup", { email, password: nobodys(), data: { name } }));
