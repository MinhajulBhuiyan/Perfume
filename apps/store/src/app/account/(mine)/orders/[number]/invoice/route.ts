import { notFound } from "next/navigation";
import { invoicePdf, pdfAnswer } from "@perfume/shared/invoice-pdf";
import { myInvoice } from "@perfume/shared/server";
import { requireAccount } from "@/lib/account";
import { askInTurn } from "@/lib/ask";
import { main } from "@/lib/parts";

/** An invoice of somebody else is not found, just like one that is not there. */
export async function GET(_: Request, { params }: RouteContext<"/account/orders/[number]/invoice">) {
  const { token } = await requireAccount();
  const { number } = await params;
  const invoice = /^SP-\d{1,15}$/.test(number) ? await main("account, an invoice", askInTurn(() => myInvoice(token, number))) : undefined;
  if (!invoice) notFound();
  return pdfAnswer(await invoicePdf(invoice), invoice.number, true);
}
