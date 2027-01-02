import Link from "next/link";
import { brand } from "@/config/brand";

/** A link that the owner typed: a page of the shop, or another website in a new tab. It was checked by ownLink. */
export function SiteLink({ href, children, className, onClick }: { href: string; children: React.ReactNode; className?: string; onClick?: () => void }) {
  const path = href.startsWith(`${brand.address}/`) ? href.slice(brand.address.length) : href;
  return path.startsWith("/") ? <Link href={path} onClick={onClick} className={className}>{children}</Link> : <a href={path} onClick={onClick} target="_blank" rel="noopener noreferrer" className={className}>{children}</a>;
}
