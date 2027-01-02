"use server";
// Register, log in and change an account. The browser's words are only tidied up here; the database checks who is asking and what may be saved.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AuthError, lockPassword, logIn, logOut, openLink, register, sendReset, setPassword } from "@perfume/shared/account-auth";
import { passwordProblem, type Saved } from "@perfume/shared/accounts";
import { accountTry, removeAddress, saveAddress, saveProfile } from "@perfume/shared/server";
import { endLogin, getAccount, loginToken, startLogin } from "./account";
import { askTwice } from "./ask";
import { getCheckout } from "./catalog";
import { scrambled, visitor } from "./visitor";

/** errors: by field, or "form" for all of it. done: it worked, and this is said. */
export type Answer = { errors?: Record<string, string>; done?: string };
type Values = Record<string, string>;

const text = (v: unknown, most = 300) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, most) : "");
const secret = (v: unknown) => (typeof v === "string" ? v.slice(0, 200) : ""); // a password stays as it is typed
const form = (problem: string): Answer => ({ errors: { form: problem } });
const AGAIN = form("The shop did not answer. Please try again.");
const TOO_MANY = form("Too many attempts. Please wait a while and try again.");
const isEmail = (v: string) => v.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

/** Runs a step. What is not expected is written in the server log, without the customer's details. */
async function step(name: string, what: () => Promise<Answer>): Promise<Answer> {
  let answer: Answer;
  try {
    if (!(await getCheckout()).accounts) return form("Accounts are not open just now.");
    answer = await what();
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error; // a redirect of Next.js
    console.error(`[shop] ACCOUNT: ${name} did not work. Reason: ${error instanceof AuthError ? `${error.code} ` : ""}${error instanceof Error ? error.message : "unknown error"}`);
    return AGAIN;
  }
  return answer;
}

/** False: this visitor, or somebody with this address, did it too often. */
async function mayTry(kinds: ["visitor" | "email", "login" | "inbox"], email: string) {
  const who = await visitor();
  if (who && !(await accountTry(kinds[0], who))) return false;
  return accountTry(kinds[1], scrambled(kinds[1], kinds[1] === "login" ? `${who} ${email}` : email));
}

const SENT = "Check your email";
/** The same words for every address, so that nobody can find out who has an account. */
const sent = (what: string): Answer => ({ done: `${SENT}. ${what} Nothing there after a few minutes? Look in the spam folder, or try again in an hour.` });
const asked = (error: unknown) => {
  if (!(error instanceof AuthError && ["over_email_send_rate_limit", "user_already_exists", "email_exists"].includes(error.code))) throw error;
  console.error(`[shop] ACCOUNT: an email was not sent. Reason: ${error.code}: ${error.message}`); // the limit for one hour, or the wait of a minute for one address
};

export async function registerAction(values: Values): Promise<Answer> {
  return step("register", async () => {
    const name = text(values?.name, 101), email = text(values?.email).toLowerCase();
    const errors: Values = {};
    if (!name) errors.name = "Enter your full name.";
    if (name.length > 100) errors.name = "At most 100 letters.";
    if (!isEmail(email)) errors.email = "Enter your email address, such as name@example.com.";
    if (Object.keys(errors).length) return { errors };
    if (!(await mayTry(["email", "inbox"], email))) return TOO_MANY;
    await register(email, name).catch(asked);
    return sent("If this address has no account yet, we sent a link to confirm it and choose a password. If you already have an account, log in or ask for a new password.");
  });
}

export async function forgotAction(values: Values): Promise<Answer> {
  return step("forgot password", async () => {
    const email = text(values?.email).toLowerCase();
    if (!isEmail(email)) return { errors: { email: "Enter your email address, such as name@example.com." } };
    if (!(await mayTry(["email", "inbox"], email))) return TOO_MANY;
    await sendReset(email).catch(asked);
    return sent("If this address has an account, we sent a link to choose a new password.");
  });
}

export async function logInAction(values: Values): Promise<Answer> {
  return step("log in", async () => {
    const email = text(values?.email).toLowerCase(), password = secret(values?.password);
    const errors: Values = {};
    if (!isEmail(email)) errors.email = "Enter your email address, such as name@example.com.";
    if (!password) errors.password = "Enter your password.";
    if (Object.keys(errors).length) return { errors };
    if (!(await mayTry(["visitor", "login"], email))) return form("Too many attempts. Please wait 15 minutes and try again, or choose a new password.");
    try {
      await startLogin(await logIn(email, password));
    } catch (error) {
      if (error instanceof AuthError && ["invalid_credentials", "email_not_confirmed", "user_banned"].includes(error.code)) return form("This email and password do not belong together. Please try again, or choose a new password.");
      if (error instanceof AuthError && error.code === "over_request_rate_limit") return TOO_MANY;
      throw error;
    }
    redirect(values.to === "checkout" ? "/checkout" : "/account");
  });
}

/** The page behind the link in an email. Opening the link proves the address; then the customer chooses the password. */
export async function choosePasswordAction(values: Values): Promise<Answer> {
  return step("choose a password", async () => {
    const type = values?.type === "recovery" ? "recovery" : "email", token = text(values?.token, 200), password = secret(values?.password);
    const problem = passwordProblem(password);
    if (problem) return { errors: { password: problem } };
    let session;
    try {
      session = await openLink(type, token);
    } catch (error) {
      if (error instanceof AuthError && error.code) return form("This link is too old or was used already. Ask for a new one with “Forgot your password?”.");
      throw error;
    }
    try {
      await setPassword(session.access, password);
    } catch (error) {
      // Whoever registered with this address first must not get in with a password of theirs.
      await lockPassword(session.access);
      await logOut(session.access, "local");
      if (error instanceof AuthError && /password/.test(error.code)) return form("This password cannot be used. Ask for a new link with “Forgot your password?” and choose another one.");
      throw error;
    }
    await logOut(session.access, "others");
    await startLogin(session);
    redirect("/account");
  });
}

export async function logOutAction() {
  const token = await loginToken();
  if (token) await logOut(token, "local").catch(() => {}); // the cookies go in any case
  await endLogin();
  redirect("/");
}

/** Saves something of the customer who is logged in. */
async function save(name: string, done: string, what: (token: string) => Promise<Saved>): Promise<Answer> {
  return step(name, async () => {
    const token = await loginToken();
    const saved = token ? await askTwice(() => what(token)) : { out: true };
    if (saved.out) redirect("/account/login");
    if (saved.errors) return { errors: saved.errors };
    revalidatePath("/account", "layout");
    return { done };
  });
}

export async function saveProfileAction(values: Values): Promise<Answer> {
  return save("save details", "Saved.", (token) => saveProfile(token, text(values?.name), text(values?.phone)));
}

export async function saveAddressAction(id: number | null, values: Values): Promise<Answer> {
  if (!(id === null || Number.isSafeInteger(id))) return AGAIN;
  const v = values ?? {};
  const address = { name: text(v.name), address1: text(v.address1), address2: text(v.address2), town: text(v.town), county: text(v.county), postcode: text(v.postcode), usual: v.usual === "yes" };
  return step("save an address", async () => {
    const token = await loginToken();
    // Once only: a new address that is sent twice would be there twice.
    const saved = token ? await saveAddress(token, id, address) : { out: true };
    if (saved.out) redirect("/account/login");
    if (saved.errors) return { errors: saved.errors };
    revalidatePath("/account", "layout");
    return { done: "Saved." };
  });
}

export async function removeAddressAction(id: number): Promise<Answer> {
  if (!Number.isSafeInteger(id)) return AGAIN;
  return save("delete an address", "Deleted.", (token) => removeAddress(token, id));
}

export async function changePasswordAction(values: Values): Promise<Answer> {
  return step("change password", async () => {
    const now = secret(values?.current), password = secret(values?.password);
    const errors: Values = {};
    if (!now) errors.current = "Enter your current password.";
    const problem = passwordProblem(password);
    if (problem) errors.password = problem;
    if (Object.keys(errors).length) return { errors };
    const mine = await getAccount();
    if (!mine) redirect("/account/login");
    if (!(await mayTry(["visitor", "login"], mine.account.email))) return TOO_MANY;
    let session;
    try {
      session = await logIn(mine.account.email, now);
    } catch (error) {
      if (error instanceof AuthError && error.code === "invalid_credentials") return { errors: { current: "This is not your password." } };
      throw error;
    }
    try {
      await setPassword(session.access, password);
    } catch (error) {
      await logOut(session.access, "local");
      if (error instanceof AuthError && /password/.test(error.code)) return { errors: { password: error.code === "same_password" ? "This is your password already." : "This password cannot be used. Choose another one." } };
      throw error;
    }
    await logOut(session.access, "others"); // also the login of this browser until now
    await startLogin(session);
    return { done: "Your password is changed. Other phones and computers are logged out." };
  });
}
