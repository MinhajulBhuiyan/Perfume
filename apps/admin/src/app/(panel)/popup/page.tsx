import type { Metadata } from "next";
import { getPopup } from "@perfume/shared/server";
import { bannerState, POPUP, ukToday, type Content } from "@perfume/shared/site";
import { SiteForm } from "@/components/site-form";
import { requireSession } from "@/lib/session";
import { savePopupPage } from "@/lib/site-actions";
import { readOr } from "@/lib/site-read";

export const metadata: Metadata = { title: "Popup" };

const STATES = { off: "Off: nobody sees it.", later: "On, but its first day is still to come.", ended: "On, but its last day is over: nobody sees it.", on: "In the shop now." };
const stateOf = (c: Content) => STATES[bannerState({ active: c.popup_on === "yes", starts_on: c.starts_on ?? null, ends_on: c.ends_on ?? null }, ukToday())];

export default async function PopupPage() {
  await requireSession();
  const { data, instead } = await readOr(getPopup(), "0017_shop_front.sql");
  return (
    <>
      <h1 className="text-2xl font-semibold">Popup</h1>
      <p className="mt-2 max-w-3xl text-sm text-ink-soft">A window that opens over the shop, once for each visitor. Never on the checkout, account and order pages.</p>
      {instead ?? (
        <>
          <p className="mt-4 text-sm font-medium">{stateOf(data!)}</p>
          <SiteForm sections={POPUP} values={data!} save={savePopupPage} button="Save popup" />
        </>
      )}
    </>
  );
}
