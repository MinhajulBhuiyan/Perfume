import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { sheetFile } from "@perfume/shared/server";
import { ukToday } from "@perfume/shared/site";
import { readFilters } from "@/lib/bulk-filters";
import { requireSession } from "@/lib/session";

/** The spreadsheet to download. Never the cost price or the supplier. */
export async function GET(request: NextRequest) {
  await requireSession();
  let file: string | undefined;
  try {
    file = await sheetFile(readFilters(Object.fromEntries(request.nextUrl.searchParams)));
  } catch (error) {
    console.error("Download failed:", error instanceof Error ? error.message : "");
  }
  if (file === undefined) redirect("/import?error=1");
  return new Response(file, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="sporshiya-products-${ukToday()}.csv"`, "Cache-Control": "no-store" },
  });
}
