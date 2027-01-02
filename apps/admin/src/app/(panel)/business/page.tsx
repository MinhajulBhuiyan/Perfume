import type { Metadata } from "next";
import { BUSINESS_FORM } from "@perfume/shared/invoice";
import { getBusinessForm } from "@perfume/shared/server";
import { DEFAULTS } from "@perfume/shared/site";
import { SiteForm } from "@/components/site-form";
import { requireSession } from "@/lib/session";
import { saveBusinessPage } from "@/lib/site-actions";
import { readOr } from "@/lib/site-read";

export const metadata: Metadata = { title: "Business and invoices" };

export default async function BusinessPage() {
  await requireSession();
  const { data, instead } = await readOr(getBusinessForm(), "0016_payment.sql");
  return (
    <>
      <h1 className="text-2xl font-semibold">Business and invoices</h1>
      {instead ?? (
        <>
          <p className="mt-2 max-w-3xl text-sm text-ink-soft">
            Invoices that are made already never change. <a href="/business/invoice" target="_blank" className="underline">See an example invoice</a> with the details that are saved now.
          </p>
          <SiteForm sections={BUSINESS_FORM} values={data!} now={{ name: DEFAULTS.name }} save={saveBusinessPage} button="Save details" />
        </>
      )}
    </>
  );
}
