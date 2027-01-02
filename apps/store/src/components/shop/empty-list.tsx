import Link from "next/link";

/** A page of the shop that has nothing on it now. It is not in the menu then, but an old link can still lead here. */
export function EmptyList({ title, children }: { title: string; children: string }) {
  return (
    <div className="shell page-pad">
      <h1 className="type-h1">{title}</h1>
      <p className="mt-4 text-muted-foreground">{children}</p>
      <Link href="/shop" className="btn btn-solid mt-6">See all perfumes</Link>
    </div>
  );
}
