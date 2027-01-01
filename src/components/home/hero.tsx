"use client";

import { useRef } from "react";
import Link from "next/link";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { ArrowDown, ArrowRight } from "lucide-react";
import { Bottle } from "@/components/product/bottle";

const ease = [0.22, 1, 0.36, 1] as const;

export function Hero() {
  const ref = useRef<HTMLElement>(null);
  const still = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const bottleY = useTransform(scrollYProgress, [0, 1], [0, still ? 0 : 120]);
  const leftX = useTransform(scrollYProgress, [0, 1], [0, still ? 0 : -90]);
  const rightX = useTransform(scrollYProgress, [0, 1], [0, still ? 0 : 90]);
  const word = "headline block text-[23vw] leading-[0.85] md:text-[min(12.5vw,13rem)]";

  return (
    <section ref={ref} className="relative flex min-h-svh flex-col overflow-hidden pt-18">
      {/* light beam */}
      <div aria-hidden className="absolute -top-1/4 left-1/2 h-[120%] w-[55vw] -translate-x-1/2 rotate-12 bg-linear-to-b from-highlight/25 via-highlight/5 to-transparent blur-3xl" />
      <div className="relative flex flex-1 flex-col justify-center py-4">
        <h1 className="pointer-events-none contents md:flex md:w-full md:items-center md:justify-between">
          <motion.span style={{ x: leftX }} className={`${word} order-1 pl-[5vw] md:-translate-y-16 md:pl-[3vw]`}>
            Worn
          </motion.span>
          <motion.span style={{ x: rightX }} className={`${word} order-3 pr-[5vw] text-right italic md:translate-y-16 md:pr-[3vw]`}>
            slowly
          </motion.span>
        </h1>
        <motion.div style={{ y: bottleY }} className="pointer-events-none order-2 grid place-items-center md:absolute md:inset-0">
          <motion.div
            initial={{ opacity: 0, y: 60, rotate: 6 }}
            animate={{ opacity: 1, y: 0, rotate: -4 }}
            transition={{ duration: 1.4, ease }}
            className="h-[34svh] md:h-[min(62svh,36rem,44vw)]"
          >
            <Bottle shape="flacon" liquid="#8a3a1c" name="Amber Vigil" className="h-full" />
          </motion.div>
        </motion.div>
      </div>
      <div className="shell relative flex flex-col items-start justify-between gap-6 pb-8 md:flex-row md:items-end md:pr-20">
        <p className="max-w-xs text-muted-foreground">
          Oud, floral, woody and fresh perfumes, composed to change through the day.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/shop" className="btn btn-solid">
            Shop perfumes <ArrowRight className="size-4" />
          </Link>
          <a href="#notes" className="btn btn-line">
            Explore the notes <ArrowDown className="size-4" />
          </a>
        </div>
      </div>
    </section>
  );
}
