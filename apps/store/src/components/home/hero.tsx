"use client";

import { useRef } from "react";
import { getImageProps } from "next/image";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { ArrowRight } from "lucide-react";
import { SiteLink } from "@/components/site-link";
import { useCatalog } from "@/components/catalog";
import type { Words } from "@perfume/shared/site";
import { inWords } from "@/lib/words";
import s from "./hero.module.css";

const common = { alt: "A clear perfume bottle with a blank label resting among pale stones and driftwood", sizes: "100vw" };
const wide = getImageProps({ ...common, src: "/images/landing-wide.jpg", width: 3360, height: 1867 }).props;
const tall = getImageProps({ ...common, src: "/images/landing-tall.jpg", width: 1600, height: 3120 }).props;

type Props = { words: Words & { hero_text?: string; hero_wide?: string; hero_tall?: string; hero_alt?: string } };

/** Landing: a small picture opens to fill the screen. Nothing here ever holds the scroll. */
export function Hero({ words: w }: Props) {
  // The owner's own pictures. One that is not there stays what it was; a phone without its own gets the one for computers.
  const forWide = w.hero_wide;
  const forTall = w.hero_tall || w.hero_wide;
  const ref = useRef<HTMLElement>(null);
  const still = useReducedMotion();
  const { total, brands } = useCatalog();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  // As the page moves on, the words fade.
  const opacity = useTransform(scrollYProgress, [0.12, 0.6], [1, 0]);

  return (
    <section ref={ref} className={forTall ? `${s.hero} ${s.own}` : s.hero}>
      <div className={s.stage}>
        <div className={s.frame}>
          <picture>
            <source media="(min-aspect-ratio: 1/1)" srcSet={forWide || wide.srcSet} sizes={forWide ? undefined : wide.sizes} />
            <img {...(forTall ? { src: forTall } : tall)} alt={w.hero_alt ?? (forTall ? "" : tall.alt)} className={s.photo} loading="eager" fetchPriority="high" />
          </picture>
        </div>
        <motion.div className={s.copy} style={still ? undefined : { opacity }}>
          <div className={w.hero_title.length + (w.hero_text?.length ?? 0) > 80 ? `${s.words} ${s.long}` : s.words}>
            <h1 className="type-hero">{w.hero_title}</h1>
            {w.hero_text ? <p>{w.hero_text}</p> : total > 0 && <p>{inWords(total)} {total === 1 ? "perfume" : "perfumes"}{brands > 0 && ` from ${brands} ${brands === 1 ? "brand" : "brands"}`}.</p>}
            <div className={s.actions}>
              <SiteLink href={w.hero_button_link} className="btn btn-solid">
                {w.hero_button} <ArrowRight className="size-4" />
              </SiteLink>
              <SiteLink href={w.hero_button2_link} className="btn btn-line">{w.hero_button2}</SiteLink>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
