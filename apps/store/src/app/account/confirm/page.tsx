import type { Metadata } from "next";
import Link from "next/link";
import { AccountForm } from "@/components/account/account-form";
import { Door } from "@/components/account/door";
import { PASSWORD } from "@perfume/shared/accounts";
import { accountsOpen } from "@/lib/account";
import { choosePasswordAction } from "@/lib/account-actions";

// The address of this page holds the key from the email: not told to other websites.
export const metadata: Metadata = { title: "Choose a password", referrer: "no-referrer" };

/** Opened from an email. Only the button uses up the link: some email programs open every link by themselves. */
export default async function ConfirmPage({ searchParams }: PageProps<"/account/confirm">) {
  await accountsOpen();
  const { type, token_hash: token } = await searchParams;
  const right = (type === "email" || type === "recovery") && typeof token === "string" && /^[\w-]{20,200}$/.test(token);
  return (
    <Door title="Choose a password" about={right ? (type === "email" ? "This confirms your email address and opens your account." : "Your old password stops working.") : undefined}>
      {right ? (
        <AccountForm
          fields={[{ key: "password", label: "New password", type: "password", autoComplete: "new-password", hint: `At least ${PASSWORD.least} letters, numbers or signs.` }]}
          start={{ type, token }}
          action={choosePasswordAction}
          button={type === "email" ? "Open my account" : "Save password"}
        />
      ) : (
        <p role="alert" className="type-body">This link is not complete. Open it again from the email, or ask for a new one.</p>
      )}
      <p className="type-small mt-8"><Link href="/account/forgot" className="link">Forgot your password?</Link></p>
    </Door>
  );
}
