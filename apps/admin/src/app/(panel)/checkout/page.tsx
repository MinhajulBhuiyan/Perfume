import type { Metadata } from "next";
import { payMode } from "@perfume/shared/payments";
import { getCheckoutState } from "@perfume/shared/server";
import { ukTime } from "@perfume/shared/orders";
import { mailReady } from "@/lib/mailer";
import { requireSession } from "@/lib/session";
import { AccountsSwitch } from "@/components/accounts-switch";
import { CheckoutSwitch } from "@/components/checkout-switch";
import { DeliveryMethods } from "@/components/delivery-methods";
import { GoogleSwitch } from "@/components/google-switch";
import { SmallForm } from "@/components/small-form";

export const metadata: Metadata = { title: "Checkout and delivery" };

export default async function CheckoutPage() {
  await requireSession();
  const state = await getCheckoutState().catch((e) => {
    console.error("Database read failed:", e instanceof Error ? e.message : "");
  });
  if (!state)
    return (
      <>
        <h1 className="text-2xl font-semibold">Checkout and delivery</h1>
        <p role="alert" className="card mt-6 p-6 text-danger">The database could not be reached. Reload to try again.</p>
      </>
    );

  const rules = { hold_minutes: String(state.hold_minutes), max_unpaid: String(state.max_unpaid), max_items: String(state.max_items), not_delivered: state.not_delivered.join(", ") };
  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold">Checkout and delivery</h1>
      <CheckoutSwitch open={state.checkout_open} running={state.running} lastRun={state.last_cancel_run && ukTime(state.last_cancel_run)} forSale={state.for_sale} uncounted={state.uncounted} ready={state.methods.some((m) => m.active)} tooLarge={state.too_large ?? 0} missing={state.missing} pay={payMode()} messages={!!process.env.STRIPE_WEBHOOK_SECRET} mail={mailReady()} />
      <DeliveryMethods methods={state.methods} />
      <section aria-labelledby="rules" className="card p-5">
        <h2 id="rules" className="font-semibold">Rules</h2>
        <SmallForm key={JSON.stringify(rules)} what="rules" values={rules} button="Save rules" />
      </section>
      {state.accounts_open !== undefined && <AccountsSwitch open={state.accounts_open} />}
      {state.google_open !== undefined && <GoogleSwitch open={state.google_open} />}
    </div>
  );
}
