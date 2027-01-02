import { invoicePdf, pdfAnswer } from "@perfume/shared/invoice-pdf";
import { exampleInvoice } from "@perfume/shared/server";
import { requireSession } from "@/lib/session";

/** What an invoice looks like with the details of now. */
export async function GET() {
  await requireSession();
  return pdfAnswer(await invoicePdf(await exampleInvoice(), true), "invoice-example", false);
}
