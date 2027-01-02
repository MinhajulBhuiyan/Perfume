import { Tabs } from "@/components/account/tabs";
import { requireAccount } from "@/lib/account";

// Each page asks for the login itself too: this part is not made again when the customer goes from page to page.
export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  await requireAccount();
  return (
    <div className="shell pt-26 pb-16 md:pb-24">
      <p className="type-h1 mb-6">Your account</p>
      <Tabs />
      {children}
    </div>
  );
}
