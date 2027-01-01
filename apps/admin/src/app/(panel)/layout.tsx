import Link from "next/link";
import { logout } from "@/lib/actions";
import { requireSession } from "@/lib/session";

const soon = ["Dashboard", "Discounts", "Orders", "Customers", "Wholesale", "Settings"];

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  await requireSession();
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <aside className="border-b border-line bg-white p-4 lg:w-56 lg:shrink-0 lg:border-r lg:border-b-0">
        <p className="px-3 text-lg font-semibold">Operator panel</p>
        <nav aria-label="Panel" className="mt-3 flex flex-wrap gap-1 lg:block lg:space-y-1">
          <Link href="/" className="block rounded-lg bg-blush px-3 py-2 text-sm font-medium">
            Products
          </Link>
          {soon.map((name) => (
            <span key={name} aria-disabled="true" className="flex items-center justify-between gap-2 px-3 py-2 text-sm text-ink-soft">
              {name}
              <span className="text-xs">Coming soon</span>
            </span>
          ))}
        </nav>
        <form action={logout} className="mt-4 max-w-52">
          <button type="submit" className="btn-line w-full">
            Log out
          </button>
        </form>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}
