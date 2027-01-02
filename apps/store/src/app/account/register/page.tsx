import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { shopOrder } from "@perfume/shared/server";
import { AccountForm } from "@/components/account/account-form";
import { Door } from "@/components/account/door";
import { accountsOpen, getAccount } from "@/lib/account";
import { registerAction } from "@/lib/account-actions";
import { askInTurn } from "@/lib/ask";
import { extra } from "@/lib/parts";

// Its address can hold the secret key of an order.
export const metadata: Metadata = { title: "Create an account", referrer: "no-referrer" };

export default async function RegisterPage({ searchParams }: PageProps<"/account/register">) {
  await accountsOpen();
  if (await extra("register, is somebody logged in", getAccount())) redirect("/account");
  // After a guest order: its name and email are filled in.
  const { order: key } = await searchParams;
  const order = typeof key === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(key) ? await extra("register, the order before it", askInTurn(() => shopOrder(key))) : undefined;
  return (
    <Door title="Create an account" about="See your orders and keep your addresses. We send you an email to confirm your address. Then you choose a password.">
      <AccountForm
        fields={[{ key: "name", label: "Full name", autoComplete: "name" }, { key: "email", label: "Email", type: "email", autoComplete: "email", hint: order ? "With the email of your order, you will see that order in your account." : undefined }]}
        start={{ name: order?.name ?? "", email: order?.email ?? "" }}
        action={registerAction}
        button="Create account"
        once
      />
      <p className="type-small mt-8">Do you have an account? <Link href="/account/login" className="link font-medium">Log in</Link></p>
    </Door>
  );
}
