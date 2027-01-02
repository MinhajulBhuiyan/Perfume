import type { Metadata } from "next";
import { HIDDEN } from "@/lib/seo";

export const metadata: Metadata = { robots: HIDDEN };

export default function AccountLayout({ children }: LayoutProps<"/account">) {
  return children;
}
