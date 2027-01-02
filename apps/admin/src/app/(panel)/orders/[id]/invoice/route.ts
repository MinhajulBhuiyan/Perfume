import { notFound } from "next/navigation";
import type { NextRequest } from "next/server";
import { invoicePdf, pdfAnswer } from "@perfume/shared/invoice-pdf";
import { getInvoice } from "@perfume/shared/server";
import { requireSession } from "@/lib/session";

/** The invoice of an order. ?save=1: as a download. */
export async function GET(request: NextRequest, { params }: RouteContext<"/orders/[id]/invoice">) {
  await requireSession();
  const { id } = await params;
  const invoice = /^\d{1,15}$/.test(id) ? await getInvoice(id) : undefined;
  if (!invoice) notFound();
  return pdfAnswer(await invoicePdf(invoice), invoice.number, request.nextUrl.searchParams.has("save"));
}
