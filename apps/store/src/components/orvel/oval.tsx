"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import { animate, motion, useIsPresent, type Transition, type Variants } from "motion/react";
import { isRemote, mainSize, money, packName, shortName, type Product } from "@/data/products";
import { Price } from "@/components/product/price";
import { QuickView } from "@/components/product/quick-view";
import { ease, type Layout, type Rect } from "./layout";
import s from "./orvel.module.css";

type Props = {
  L: Layout;
  product: Product;
  rect: Rect;
  /** Phone category pair: -1 or 1 puts the price and name beside the oval. */
  side?: number;
  variants: Variants;
  transition: Transition;
  still: boolean;
  onOpen: () => void;
  quickView?: boolean;
};

/** A bottle in an oval. Hover, focus or a first tap turns it over and shows its name. */
export function Oval({ L, product, rect, side = 0, variants, transition, still, onOpen, quickView }: Props) {
  const [on, setOn] = useState(false);
  const [face, setFace] = useState(0); // 0 bottle, 1 ingredients
  const disc = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const path = useRef<SVGPathElement>(null);
  const text = useRef<SVGTextElement>(null);
  const run = useRef<SVGTextPathElement>(null);
  const progress = useRef(0);
  const touch = useRef(false);
  const id = useId();
  const present = useIsPresent();

  const { w, h } = rect;
  const u = L.mode === "wide" ? L.u : L.W / (L.mode === "tablet" ? 768 : 390);
  const off = L.mode === "wide" ? 17 * u : 2;
  const rx = w / 2 + off;
  const ry = h / 2 + off;
  const d = `M${w / 2},${h / 2 + ry}A${rx},${ry} 0 1 1 ${w / 2},${h / 2 - ry}A${rx},${ry} 0 1 1 ${w / 2},${h / 2 + ry}`;
  const nameSize = Math.max(11, Math.min(38 * u, w * (L.mode === "wide" ? 0.16 : L.mode === "tablet" ? 0.1 : 0.13)));
  const famSize = Math.max(11, 15 * u);
  const size = mainSize(product);
  // Turned over: the ingredients, or else a second picture of the product.
  const back = product.notesImage || product.photos[0] || product.image;

  const place = (p: number) => {
    progress.current = p;
    if (!path.current || !text.current || !run.current) return;
    const length = path.current.getTotalLength();
    const size = text.current.getComputedTextLength();
    run.current.setAttribute("startOffset", String(-size + (length / 2 + size / 2) * p));
    text.current.style.visibility = p > 0 ? "visible" : "hidden";
  };
  useLayoutEffect(() => place(progress.current));

  useEffect(() => {
    const sweep = animate(progress.current, on ? 1 : 0, { duration: still ? 0 : on ? 0.68 : 0.5, ease: ease.name, onUpdate: place });
    return () => sweep.stop();
  }, [on, still]);

  useEffect(() => {
    const want = on ? 1 : 0;
    const el = disc.current;
    if (!el) return;
    if (still) {
      const t = setTimeout(() => setFace(want));
      return () => clearTimeout(t);
    }
    const coin = animate(el, { scaleY: face === want ? 1 : 0.012 }, { duration: face === want ? 0.42 : 0.25, ease: face === want ? "easeOut" : "easeIn" });
    if (face !== want) coin.then(() => setFace(want));
    return () => coin.stop();
  }, [on, face, still]);

  // A tap elsewhere turns the oval back.
  useEffect(() => {
    if (!on) return;
    const away = (e: PointerEvent) => !button.current?.contains(e.target as Node) && setOn(false);
    addEventListener("pointerdown", away);
    return () => removeEventListener("pointerdown", away);
  }, [on]);

  const price = (
    <span
      className={s.cost}
      style={
        side
          ? { top: "50%", left: side > 0 ? w + 8 : undefined, right: side < 0 ? w + 8 : undefined, textAlign: side > 0 ? "left" : "right", transform: "translateY(-50%)" }
          : { top: h + 10, left: "50%", textAlign: "center", transform: "translateX(-50%)" }
      }
    >
      {size && <>From <Price price={size.price} was={size.was} /></>}
      {size && size.units > 1 && <small>for the {packName(product, size)}</small>}
    </span>
  );

  return (
    <motion.div
      className={s.oval}
      variants={variants}
      initial="from"
      animate="rest"
      exit="gone"
      transition={transition}
      inert={!present}
      style={{ zIndex: on ? 3 : undefined }}
    >
      <button
        ref={button}
        type="button"
        className={s.ovalButton}
        aria-label={size ? `${product.name}, from ${money(size.price)}` : product.name}
        onPointerDown={(e) => (touch.current = e.pointerType === "touch")}
        onPointerEnter={(e) => e.pointerType === "mouse" && setOn(true)}
        onPointerLeave={(e) => e.pointerType === "mouse" && setOn(false)}
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && setOn(true)}
        onBlur={() => setOn(false)}
        onClick={() => {
          // Touch: the first tap shows the scent, the second opens it.
          if (touch.current && !on) setOn(true);
          else onOpen();
          touch.current = false;
        }}
      >
        <span ref={disc} className={s.disc}>
          <Image src={product.image} unoptimized={isRemote(product.image)} alt="" fill sizes="(max-width: 600px) 50vw, 25vw" style={{ visibility: face ? "hidden" : undefined }} />
          <Image src={back} unoptimized={isRemote(back)} alt="" fill sizes="(max-width: 600px) 50vw, 25vw" className={product.notesImage ? s.whole : undefined} style={{ visibility: face ? "visible" : "hidden" }} />
        </span>
        {price}
        {!side && (
          <svg className={s.name} aria-hidden>
            <defs>
              <path id={id} ref={path} d={d} />
            </defs>
            <text ref={text} style={{ fontSize: nameSize, visibility: "hidden" }}>
              <textPath ref={run} href={`#${id}`}>{shortName(product).toUpperCase()}</textPath>
            </text>
          </svg>
        )}
        <span
          className={s.fam}
          aria-hidden
          style={
            side
              ? { bottom: h / 2 + 22, left: side > 0 ? w + 8 : undefined, right: side < 0 ? w + 8 : undefined, textAlign: side > 0 ? "left" : "right", fontSize: famSize, width: Math.max(80, Math.min(160, L.W * 0.62 - w / 2 - 16)) }
              : { top: -(off + nameSize * 0.74 + famSize * 1.9), left: "50%", transform: "translateX(-50%)", fontSize: famSize, whiteSpace: "nowrap" }
          }
        >
          <span style={{ transform: on ? "none" : "translateY(105%)", transition: still ? "none" : `transform .3s ease-out ${on ? ".24s" : "0s"}` }}>
            {product.family}
            {side !== 0 && <i>{shortName(product)}</i>}
          </span>
        </span>
      </button>
      {quickView && <QuickView product={product} className={s.quick} />}
    </motion.div>
  );
}
