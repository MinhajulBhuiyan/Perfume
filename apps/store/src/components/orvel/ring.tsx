"use client";

import { useEffect, useRef, type RefObject } from "react";
import { motion, useMotionValue, useSpring } from "motion/react";
import s from "./orvel.module.css";

/** The ring cursor. It only exists for a mouse, and only while the pointer is over `area`. */
export function Ring({ area }: { area: RefObject<HTMLElement | null> }) {
  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  const sx = useSpring(x, { stiffness: 900, damping: 55, mass: 0.5 });
  const sy = useSpring(y, { stiffness: 900, damping: 55, mass: 0.5 });
  const ring = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = area.current;
    if (!el || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const set = (on: boolean) => {
      el.classList.toggle(s.hasRing, on);
      if (ring.current) ring.current.style.visibility = on ? "visible" : "hidden";
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return set(false);
      x.set(e.clientX - 22);
      y.set(e.clientY - 22);
      set(true);
    };
    const leave = () => set(false);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    addEventListener("scroll", leave, { passive: true });
    return () => {
      set(false);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      removeEventListener("scroll", leave);
    };
  }, [area, x, y]);

  return <motion.div ref={ring} className={s.ring} style={{ x: sx, y: sy }} aria-hidden />;
}
