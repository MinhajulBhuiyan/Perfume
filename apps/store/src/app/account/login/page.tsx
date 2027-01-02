import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccountForm } from "@/components/account/account-form";
import { Door } from "@/components/account/door";
import { accountsOpen, getAccount } from "@/lib/account";
import { logInAction } from "@/lib/account-actions";
import { extra } from "@/lib/parts";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/account/login">) {
  await accountsOpen();
  const to = (await searchParams).to === "checkout" ? "checkout" : "";
  if (await extra("log in, is somebody logged in", getAccount())) redirect(to ? "/checkout" : "/account");
  return (
    <Door title="Log in">
      <AccountForm
        fields={[{ key: "email", label: "Email", type: "email", autoComplete: "email" }, { key: "password", label: "Password", type: "password", autoComplete: "current-password" }]}
        start={{ to }}
        action={logInAction}
        button="Log in"
      />
      <p className="type-small mt-8"><Link href="/account/forgot" className="link">Forgot your password?</Link></p>
      <p className="type-small mt-3">New here? <Link href="/account/register" className="link font-medium">Create an account</Link></p>
      <p className="type-small mt-3 text-muted-foreground">You can also order without an account.</p>
    </Door>
  );
}
