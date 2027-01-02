import type { Metadata } from "next";
import Link from "next/link";
import { AccountForm } from "@/components/account/account-form";
import { Door } from "@/components/account/door";
import { accountsOpen } from "@/lib/account";
import { forgotAction } from "@/lib/account-actions";

export const metadata: Metadata = { title: "Forgot your password?" };

export default async function ForgotPage() {
  await accountsOpen();
  return (
    <Door title="Forgot your password?" about="Enter your email address. We send you a link to choose a new password.">
      <AccountForm fields={[{ key: "email", label: "Email", type: "email", autoComplete: "email" }]} action={forgotAction} button="Send the link" once />
      <p className="type-small mt-8"><Link href="/account/login" className="link">Back to log in</Link></p>
    </Door>
  );
}
