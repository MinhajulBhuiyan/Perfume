// The invoice as a PDF: A4, black and white. Server only. The font is inside, so that every name is printed as it is written.
import "server-only";
import PDFDocument from "pdfkit";
import { ukDay, type Invoice } from "./invoice.ts";
import { BOLD, REGULAR } from "./invoice-fonts.ts";

const money = (n: number) => `£${n.toFixed(2)}`;
const LEFT = 50, RIGHT = 545, WIDTH = RIGHT - LEFT, BOTTOM = 770;
const fonts = { regular: Buffer.from(REGULAR, "base64"), bold: Buffer.from(BOLD, "base64") };

/** example: written across the top, for the owner who wants to see what an invoice looks like. */
export function invoicePdf(v: Invoice, example = false): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", margins: { top: 50, left: LEFT, right: 595 - RIGHT, bottom: 842 - BOTTOM }, font: fonts.regular as never, bufferPages: true, lang: "en-GB", displayTitle: true, info: { Title: `Invoice ${v.number}`, Author: v.seller.trading_name } });
  const parts: Buffer[] = [];
  const made = new Promise<Buffer>((done, stop) => {
    doc.on("data", (part: Buffer) => parts.push(part));
    doc.on("end", () => done(Buffer.concat(parts)));
    doc.on("error", stop);
  });
  doc.registerFont("regular", fonts.regular).registerFont("bold", fonts.bold);

  const write = (text: string, x: number, y: number, width: number, { bold = false, size = 9.5, align = "left" as "left" | "right", color = "#000" } = {}) => {
    doc.font(bold ? "bold" : "regular").fontSize(size).fillColor(color).text(text, x, y, { width, align, lineGap: 1.5 });
    return doc.y;
  };
  const line = (y: number, weight = 0.5) => doc.moveTo(LEFT, y).lineTo(RIGHT, y).lineWidth(weight).strokeColor("#000").stroke();
  /** Starts a new page when this much does not fit any more. */
  const room = (y: number, needed: number) => {
    if (y + needed <= BOTTOM) return y;
    doc.addPage();
    return 50;
  };

  // The name of the document, its numbers, and who sells.
  const whole = v.refunded > 0 && v.refunded >= v.total;
  let y = 50;
  if (example) y = write("EXAMPLE. Not a real invoice.", LEFT, y, WIDTH, { bold: true, size: 11 }) + 8;
  const top = y;
  write("Invoice", LEFT, top - 4, 250, { bold: true, size: 26 });
  let side = top;
  for (const [name, value] of [["Invoice number", v.number], ["Invoice date", ukDay(v.issued_at)], ["Order number", v.order]]) {
    write(name, 330, side, 100, { color: "#444" });
    side = write(value, 430, side, RIGHT - 430, { bold: true, align: "right" }) + 1;
  }
  if (whole) {
    doc.rect(330, side + 6, RIGHT - 330, 26).lineWidth(1.5).strokeColor("#000").stroke();
    side = write(`Refunded ${v.refunded_at ? ukDay(v.refunded_at) : ""}`, 330, side + 12, RIGHT - 330, { bold: true, size: 11, align: "center" as never }) + 8;
  }
  const s = v.seller;
  y = write(s.legal_name || s.trading_name, LEFT, top + 40, 260, { bold: true, size: 10.5 });
  const about = [s.legal_name && s.trading_name !== s.legal_name && `Trading as ${s.trading_name}`, s.address, s.email, s.phone, s.company_number && `Company number ${s.company_number}`, s.vat_number && `VAT number ${s.vat_number}`];
  y = write(about.filter(Boolean).join("\n"), LEFT, y, 260);
  y = Math.max(y, side) + 18;

  // Who buys.
  const columns: [string, string[]][] = [["Customer", [v.customer.name, v.customer.email, v.customer.phone]], ["Billing address", v.billing], ["Delivery address", v.delivery]];
  line(y);
  const under = columns.map(([title, lines], i) => write(lines.join("\n"), LEFT + i * 168, write(title, LEFT + i * 168, y + 10, 156, { bold: true }) + 1, 156));
  y = Math.max(...under) + 18;

  // What was bought.
  const heads = (at: number) => {
    line(at, 1);
    for (const [name, x, width, align] of [["Item", LEFT, 240, "left"], ["Size", 300, 75, "left"], ["Quantity", 375, 50, "right"], ["Unit price", 425, 60, "right"], ["Total", 485, 60, "right"]] as const) write(name, x, at + 6, width, { bold: true, align });
    line(at + 24);
    return at + 31;
  };
  y = heads(room(y, 80));
  for (const i of v.items) {
    doc.font("regular").fontSize(9.5);
    const tall = doc.heightOfString(i.name, { width: 240, lineGap: 1.5 }) + (i.brand ? 14 : 0);
    const next = room(y, tall + 10);
    if (next !== y) y = heads(next);
    let end = write(i.name, LEFT, y, 240);
    if (i.brand) end = write(i.brand, LEFT, end, 240, { size: 8.5, color: "#444" });
    write(i.size, 300, y, 75);
    write(String(i.qty), 375, y, 50, { align: "right" });
    write(money(i.price), 425, y, 60, { align: "right" });
    write(money(i.total), 485, y, 60, { align: "right" });
    y = end + 7;
  }
  line(y);

  // The money.
  const sums: [string, string, boolean?][] = [["Subtotal", money(v.subtotal)]];
  if (v.discount) sums.push(["Discount", `-${money(v.discount)}`]);
  sums.push([`Delivery (${v.delivery_name})`, v.delivery_price ? money(v.delivery_price) : "Free"]);
  sums.push(["Total", money(v.total), true]);
  if (v.vat) sums.push(["Net amount, without VAT", money(v.vat.net)], [`VAT (${v.vat.rate}%), included in the total`, money(v.vat.amount)]);
  sums.push(["Amount paid", money(v.paid), true]);
  if (v.refunded) sums.push([`Refunded${v.refunded_at ? ` on ${ukDay(v.refunded_at)}` : ""}`, `-${money(v.refunded)}`, true]);
  y = room(y + 10, sums.length * 17 + 40);
  for (const [name, value, bold] of sums) {
    const end = write(name, 270, y, 205, { bold });
    write(value, 475, y, RIGHT - 475, { bold, align: "right" });
    y = end + 3;
  }
  y = write(`Paid on ${ukDay(v.paid_at)}${v.method ? ` by ${v.method}` : ""}.`, LEFT, y + 10, WIDTH) + 14;

  // The short terms, and where the full ones are.
  const links: [string, string][] = [["Full terms", v.terms_link], ["Returns policy", v.returns_link]];
  doc.font("regular").fontSize(8.5);
  y = room(y, Math.min(600, doc.heightOfString(v.terms, { width: WIDTH, lineGap: 1.5 }) + 55));
  line(y);
  y = write("Returns and terms", LEFT, y + 10, WIDTH, { bold: true }) + 2;
  y = write(v.terms, LEFT, y, WIDTH, { size: 8.5 }) + 5;
  for (const [name, link] of links) {
    y = room(y, 14);
    doc.font("regular").fontSize(8.5).fillColor("#000").text(`${name}: `, LEFT, y, { continued: true }).text(link, { link, underline: true });
    y = doc.y + 2;
  }

  // On every page, when there is more than one.
  const { count } = doc.bufferedPageRange();
  for (let n = 0; n < count && count > 1; n++) {
    doc.switchToPage(n);
    doc.page.margins.bottom = 0; // otherwise these words make a new page
    write(`Invoice ${v.number}, page ${n + 1} of ${count}`, LEFT, 800, WIDTH, { size: 8, align: "right", color: "#444" });
  }
  doc.end();
  return made;
}

/** The answer of a page that gives the PDF. save: as a download, otherwise it opens. */
export const pdfAnswer = (pdf: Buffer, name: string, save: boolean) =>
  new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `${save ? "attachment" : "inline"}; filename="${name}.pdf"`, "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex", "X-Content-Type-Options": "nosniff" },
  });
