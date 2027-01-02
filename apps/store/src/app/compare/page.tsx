import type { Metadata } from "next";
import { CompareView } from "@/components/compare/compare-view";
import { HIDDEN } from "@/lib/seo";

export const metadata: Metadata = { title: "Compare perfumes", description: "Your chosen perfumes side by side.", robots: HIDDEN };

export default function ComparePage() {
  return (
    <div className="shell pt-26 pb-16 md:pb-24">
      <h1 className="type-h1 mb-8">Compare</h1>
      <CompareView />
    </div>
  );
}
