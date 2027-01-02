import type { Metadata } from "next";
import { Addresses } from "@/components/account/addresses";
import { requireAccount } from "@/lib/account";

export const metadata: Metadata = { title: "Your addresses" };

export default async function AddressesPage() {
  const { account } = await requireAccount();
  return (
    <div className="max-w-2xl">
      <h1 className="type-h3 mb-5">Your addresses</h1>
      <Addresses addresses={account.addresses} name={account.name} />
    </div>
  );
}
