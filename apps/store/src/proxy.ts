// Keeps a customer logged in: gets new keys from Supabase when the old one is almost over. Only on the pages that look at the login.
import { NextResponse, type NextRequest } from "next/server";
import { AuthError, renew } from "@perfume/shared/account-auth";
import { ACCESS, cookiesOf, fresh, REFRESH } from "@/lib/login-cookies";

export const config = { matcher: ["/account/:path*", "/checkout", "/order/:path*"] };

export async function proxy(request: NextRequest) {
  const old = request.cookies.get(REFRESH)?.value;
  if (!old || fresh(request.cookies.get(ACCESS)?.value)) return NextResponse.next();
  try {
    const cookies = cookiesOf(await renew(old), request.headers.get("x-forwarded-proto") === "https");
    for (const { name, value } of cookies) request.cookies.set(name, value); // for the page
    const response = NextResponse.next({ request });
    for (const cookie of cookies) response.cookies.set(cookie); // for the browser
    return response;
  } catch (error) {
    if (!(error instanceof AuthError && error.code)) return NextResponse.next(); // no answer: try again at the next page
    for (const name of [ACCESS, REFRESH]) request.cookies.delete(name); // this login is over
    const response = NextResponse.next({ request });
    for (const name of [ACCESS, REFRESH]) response.cookies.delete(name);
    return response;
  }
}
