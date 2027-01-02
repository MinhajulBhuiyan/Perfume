import Link from "next/link";

/** Previous and next under a list. link: the address of a page. */
export function Pages({ page, pages, link }: { page: number; pages: number; link: (page: number) => string }) {
  if (pages < 2) return null;
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center gap-3 text-sm">
      {page > 1 && <Link href={link(Math.min(page - 1, pages))} className="btn-line">Previous</Link>}
      Page {Math.min(page, pages)} of {pages}
      {page < pages && <Link href={link(page + 1)} className="btn-line">Next</Link>}
    </nav>
  );
}
