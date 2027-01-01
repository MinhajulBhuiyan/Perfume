import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

type Props = {
  page: number;
  pages: number;
  href: (page: number) => string;
  onGo?: (page: number) => void; // in place of following the link
};

/** Links to the pages of a list. Nothing when there is only one. */
export function Pages({ page, pages, href, onGo }: Props) {
  if (pages < 2) return null;
  const last = Math.min(page, pages);
  const numbers = [...new Set([1, last - 1, last, last + 1, pages])].filter((n) => n >= 1 && n <= pages);
  const link = (n: number, label: string, children: React.ReactNode, className = "") => (
    <Link
      href={href(n)}
      aria-label={label}
      aria-current={n === last ? "page" : undefined}
      onClick={onGo && ((e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        onGo(n);
      })}
      className={`icon-btn !size-9 ${className}`}
    >
      {children}
    </Link>
  );
  const arrow = (n: number, label: string, icon: React.ReactNode) =>
    n < 1 || n > pages ? <span aria-hidden className="icon-btn !size-9 !cursor-default opacity-30 hover:!bg-transparent">{icon}</span> : link(n, label, icon);
  return (
    <nav aria-label="Pages" className="mt-12 flex items-center justify-center gap-0.5 sm:gap-2">
      {arrow(last - 1, "Previous page", <ChevronLeft className="size-4" />)}
      {numbers.map((n, i) => (
        <span key={n} className="flex items-center gap-0.5 sm:gap-2">
          {i > 0 && n - numbers[i - 1] > 1 && <span aria-hidden className="w-6 text-center">…</span>}
          {link(n, `Page ${n}`, n, "type-small aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground")}
        </span>
      ))}
      {arrow(last + 1, "Next page", <ChevronRight className="size-4" />)}
    </nav>
  );
}
