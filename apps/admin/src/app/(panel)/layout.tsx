import { logout } from "@/lib/actions";
import { requireSession } from "@/lib/session";
import { Menu } from "@/components/menu";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  await requireSession();
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <aside className="border-b border-line bg-white p-4 lg:w-56 lg:shrink-0 lg:border-r lg:border-b-0">
        <p className="px-3 text-lg font-semibold">Operator panel</p>
        <Menu />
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
