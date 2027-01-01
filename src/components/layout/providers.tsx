"use client";

import { useEffect } from "react";
import { MotionConfig } from "motion/react";
import { useCart } from "@/lib/cart";

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    useCart.persist.rehydrate();
  }, []);
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
