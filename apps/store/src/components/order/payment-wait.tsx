"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const EVERY = 2500;
const TIMES = 24;

/** After the payment page: looks again until the payment has arrived here. */
export function PaymentWait() {
  const router = useRouter();
  const [times, setTimes] = useState(0);
  useEffect(() => {
    if (times >= TIMES) return;
    const timer = setTimeout(() => {
      router.refresh();
      setTimes(times + 1);
    }, EVERY);
    return () => clearTimeout(timer);
  }, [times, router]);
  return (
    <p role="status" className="type-body mt-3 max-w-2xl">
      {times < TIMES ? "We are checking your payment. This takes a few seconds…" : "Your payment is not confirmed yet. Please do not pay again. Open this page again in a few minutes: it always shows the newest status."}
    </p>
  );
}
