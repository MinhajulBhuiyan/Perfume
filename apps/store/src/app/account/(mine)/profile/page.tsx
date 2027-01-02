import type { Metadata } from "next";
import { PASSWORD } from "@perfume/shared/accounts";
import { AccountForm } from "@/components/account/account-form";
import { requireAccount } from "@/lib/account";
import { changePasswordAction, saveProfileAction } from "@/lib/account-actions";

export const metadata: Metadata = { title: "Your details" };

export default async function ProfilePage() {
  const { account } = await requireAccount();
  return (
    <div className="grid max-w-4xl gap-14 md:grid-cols-2">
      <section aria-labelledby="details">
        <h1 id="details" className="type-h3 mb-5">Your details</h1>
        <p className="type-small mb-5"><span className="mb-1.5 block font-medium">Email</span><span className="type-body break-all">{account.email}</span></p>
        <AccountForm
          fields={[{ key: "name", label: "Full name", autoComplete: "name" }, { key: "phone", label: "Phone (optional)", type: "tel", autoComplete: "tel", hint: "Filled in for you at checkout." }]}
          start={{ name: account.name, phone: account.phone }}
          action={saveProfileAction}
          button="Save"
        />
      </section>
      <section aria-labelledby="password-title">
        <h2 id="password-title" className="type-h3 mb-5">Change password</h2>
        <AccountForm
          fields={[
            { key: "current", label: "Current password", type: "password", autoComplete: "current-password" },
            { key: "password", label: "New password", type: "password", autoComplete: "new-password", hint: `At least ${PASSWORD.least} letters, numbers or signs.` },
          ]}
          action={changePasswordAction}
          button="Change password"
        />
      </section>
    </div>
  );
}
