"use client";

import { useRef } from "react";
import Link from "next/link";
import { getImageProps } from "next/image";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { ArrowRight } from "lucide-react";
import { useCatalog } from "@/components/catalog";
import { inWords } from "@/lib/words";
import s from "./hero.module.css";

const common = { alt: "A clear perfume bottle with a blank label resting among pale stones and driftwood", sizes: "100vw" };
const wide = getImageProps({ ...common, src: "/images/landing-wide.jpg", width: 3360, height: 1867 }).props;
const tall = getImageProps({ ...common, src: "/images/landing-tall.jpg", width: 1600, height: 3120 }).props;

/** Landing: a small picture opens to fill the screen. Nothing here ever holds the scroll. */
export function Hero() {
  const ref = useRef<HTMLElement>(null);
  const still = useReducedMotion();
  const { total, brands } = useCatalog();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  // As the page moves on, the words fade.
  const opacity = useTransform(scrollYProgress, [0.12, 0.6], [1, 0]);

  return (
    <section ref={ref} className={s.hero}>
      <div className={s.stage}>
        <div className={s.frame}>
          <picture>
            <source media="(min-aspect-ratio: 1/1)" srcSet={wide.srcSet} sizes={wide.sizes} />
            <img {...tall} alt={tall.alt} className={s.photo} loading="eager" fetchPriority="high" />
          </picture>
        </div>
        <motion.div className={s.copy} style={still ? undefined : { opacity }}>
          <div className={s.words}>
            <h1 className="type-hero">Oud, rose, cedar and sea salt.</h1>
            {total > 0 && <p>{inWords(total)} {total === 1 ? "perfume" : "perfumes"}{brands.length > 0 && ` from ${brands.length} ${brands.length === 1 ? "brand" : "brands"}`}.</p>}
            <div className={s.actions}>
              <Link href="/shop" className="btn btn-solid">
                Shop perfumes <ArrowRight className="size-4" />
              </Link>
              <Link href="/brands" className="btn btn-line">Browse brands</Link>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
