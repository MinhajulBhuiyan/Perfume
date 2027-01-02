import { notFound } from "next/navigation";
import { invoicePdf, pdfAnswer } from "@perfume/shared/invoice-pdf";
import { shopInvoice } from "@perfume/shared/server";
import { askInTurn } from "@/lib/ask";
import { main } from "@/lib/parts";
import { isKey } from "@/lib/payment";

/** The address is the only key to it, as for the page of the order. */
export async function GET(_: Request, { params }: RouteContext<"/order/[key]/invoice">) {
  const { key } = await params;
  const invoice = isKey(key) ? await main("an invoice", askInTurn(() => shopInvoice(key))) : null;
  if (!invoice) notFound();
  return pdfAnswer(await invoicePdf(invoice), invoice.number, true);
}
