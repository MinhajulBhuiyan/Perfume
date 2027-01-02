import type { Metadata } from "next";
import Link from "next/link";
import { MISSING, type Missing } from "@perfume/shared/bulk";
import { getMissing } from "@perfume/shared/server";
import { requireSession } from "@/lib/session";
import { readOr } from "@/lib/site-read";

export const metadata: Metadata = { title: "Missing information" };

export default async function MissingPage() {
  await requireSession();
  const { data, instead } = await readOr(getMissing(), "0015_bulk.sql");
  return (
    <>
      <h1 className="text-2xl font-semibold">Missing information</h1>
      {instead ?? (
        <>
          <p className="mt-2 max-w-3xl text-sm text-ink-soft">You have {data!.products} products in {data!.sizes} sizes. Hidden products count too. A size without a stock number cannot be ordered online.</p>
          <div className="card mt-6 max-w-3xl overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-ink-soft">
                <tr>{["What", "Missing in", "Fix it"].map((h) => <th key={h} scope="col" className="px-4 py-3 font-medium">{h}</th>)}</tr>
              </thead>
              <tbody>
                {(Object.keys(MISSING) as Missing[]).map((k) => {
                  const n = data!.missing[k] ?? { products: 0, sizes: 0 };
                  return (
                    <tr key={k} className="border-b border-line last:border-0">
                      <th scope="row" className="px-4 py-2 font-medium">{MISSING[k]}</th>
                      <td className="px-4 py-2">{k === "stock" ? `${n.sizes} of ${data!.sizes} sizes` : `${n.products} of ${data!.products} products`}</td>
                      <td className="px-4 py-2">{n.sizes ? <Link href={`/bulk?missing=${k}`} aria-label={`Show what has no ${MISSING[k].toLowerCase()}`} className="inline-block py-2 underline">Show them</Link> : <span className="inline-block py-2 text-ink-soft">Complete</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-4 max-w-3xl text-sm text-ink-soft">For notes, texts and pictures, press the name of a product there, or fill them in with a <Link href="/import" className="underline">spreadsheet</Link>.</p>
        </>
      )}
    </>
  );
}
