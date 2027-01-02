import "server-only";
import nodemailer from "nodemailer";
import { money } from "@perfume/shared";
import { invoicePdf } from "@perfume/shared/invoice-pdf";
import type { Invoice } from "@perfume/shared/invoice";
import { claimEmail, emailDone, getInvoice, getOrder, NotReady } from "@perfume/shared/server";

// The order confirmation with the invoice, sent with the Gmail address of the business.

export const mailReady = () => !!process.env.GMAIL_USER && !!process.env.GMAIL_APP_PASSWORD;

const safe = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** What went wrong, for the owner. Only a code goes to the log: never the address of the customer. */
function problemOf(error: unknown) {
  const code = (error as { code?: string })?.code ?? "";
  console.error(`Email not sent: ${code || (error instanceof Error ? error.name : "unknown error")}`);
  if (code === "EAUTH") return "Gmail refused the login. Check GMAIL_USER and GMAIL_APP_PASSWORD.";
  if (code === "EENVELOPE") return "Gmail did not accept the email address of the customer.";
  if (["ETIMEDOUT", "ECONNECTION", "ESOCKET", "EDNS"].includes(code)) return "Gmail did not answer.";
  return "The email could not be made or sent.";
}

/** The words of the email. link: the page of the order. */
function letter(v: Invoice, link: string) {
  const shop = v.seller.trading_name;
  const rows: [string, string][] = [
    ...v.items.map((i): [string, string] => [`${i.qty} × ${i.name}${i.brand ? `, ${i.brand}` : ""}, ${i.size}`, money(i.total)]),
    [`Delivery: ${v.delivery_name}`, v.delivery_price ? money(v.delivery_price) : "Free"],
    ["Total, paid", money(v.total)],
  ];
  const contact = [v.seller.email, v.seller.phone].filter(Boolean).join(" or ");
  const before = [`Hello ${v.customer.name},`, `Thank you for your order at ${shop}. Your payment has arrived, and we will get your order ready.`, `Order number: ${v.order}`];
  const after = ["Your invoice is attached to this email as a PDF.", ...(contact ? [`Questions? Write or call: ${contact}.`] : []), shop];
  return {
    text: [...before, rows.map(([a, b]) => `${a}: ${b}`).join("\n"), `Delivery address:\n${v.delivery.join("\n")}`, `Follow your order: ${link}`, ...after].join("\n\n"),
    html: [
      ...before.map((t) => `<p>${safe(t)}</p>`),
      `<table cellpadding="6" style="border-collapse:collapse">${rows.map(([a, b], i) => `<tr style="border-top:1px solid #ccc${i === rows.length - 1 ? ";font-weight:bold" : ""}"><td>${safe(a)}</td><td align="right">${safe(b)}</td></tr>`).join("")}</table>`,
      `<p><b>Delivery address</b><br>${v.delivery.map(safe).join("<br>")}</p>`,
      `<p><a href="${safe(link)}">Follow your order</a></p>`,
      ...after.map((t) => `<p>${safe(t)}</p>`),
    ].join("\n"),
  };
}

/** Sends it once. again: also when it was sent before. Gives a message when it was not sent; the order itself never changes. */
export async function sendInvoice(id: number | string, again = false): Promise<string | undefined> {
  let problem = "";
  try {
    if (!(await claimEmail(id, again))) return again ? "This email is being sent just now. Reload this page in a minute." : undefined;
  } catch (error) {
    if (!(error instanceof NotReady)) console.error("Email not sent, the database did not answer:", error instanceof Error ? error.message : "");
    return "The database could not be reached. Nothing was sent. Try again.";
  }
  try {
    const [invoice, order] = await Promise.all([getInvoice(id), getOrder(String(id))]);
    if (!invoice || !order) throw new Error("no invoice");
    if (!mailReady()) {
      problem = "Gmail is not set up yet (GMAIL_USER and GMAIL_APP_PASSWORD).";
      console.error("Email not sent: GMAIL_USER or GMAIL_APP_PASSWORD is missing");
    } else {
      const { GMAIL_USER: user = "", GMAIL_APP_PASSWORD: password = "" } = process.env;
      const gmail = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass: password.replace(/\s/g, "") }, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000 });
      await gmail.sendMail({
        from: { name: invoice.seller.trading_name, address: user },
        to: { name: invoice.customer.name, address: invoice.customer.email },
        replyTo: invoice.seller.email || undefined,
        subject: `Your ${invoice.seller.trading_name} order ${invoice.order}`,
        ...letter(invoice, `${new URL(invoice.terms_link).origin}/order/${order.key}`),
        attachments: [{ filename: `${invoice.number}.pdf`, content: await invoicePdf(invoice), contentType: "application/pdf" }],
      });
    }
  } catch (error) {
    problem = problemOf(error);
  }
  await emailDone(id, problem).catch((error) => console.error("The state of an email was not saved:", error instanceof Error ? error.message : ""));
  return problem ? `Not sent. ${problem}` : undefined;
}
