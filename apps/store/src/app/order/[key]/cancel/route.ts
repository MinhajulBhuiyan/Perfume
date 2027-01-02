import { redirect } from "next/navigation";
import { giveUp, isKey } from "@/lib/payment";

/** The customer comes back from the payment page without paying. */
export async function GET(_: Request, { params }: RouteContext<"/order/[key]/cancel">) {
  const { key } = await params;
  const status = isKey(key)
    ? await giveUp(key).catch((error) => {
        console.error(`[shop] NOT CANCELLED: an order that is not paid. It is cancelled automatically later. Reason: ${error instanceof Error ? error.message : "unknown error"}`);
      })
    : null;
  redirect(status === "Cancelled" ? "/checkout?back=1" : status === null ? "/" : `/order/${key}`);
}
