"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { brand } from "@/config/brand";
import { allNotes, isRemote, money, photoFrame, productImage, type Product } from "@/data/products";
import { useCatalog } from "@/components/catalog";
import { useCart } from "@/lib/cart";
import { ease, type Layout } from "./layout";
import s from "./orvel.module.css";

type Props = { L: Layout; product: Product; still: boolean; onSwitch: (slug: string) => void; onBack: () => void };

/** The large product view: text column, and one big bottle with its name curved over it. */
export function ItemView({ L, product, still, onSwitch, onBack }: Props) {
  const { W, H, u, X, mode, side } = L;
  const wide = mode === "wide";
  const add = useCart((c) => c.add);
  const { products } = useCatalog();
  const [picked, setPicked] = useState<{ slug: string; ml: number } | null>(null);
  const usual = [product.sizes[1], ...product.sizes].find((z) => z && z.stock > 0) ?? product.sizes[0];
  const size = (picked?.slug === product.slug && product.sizes.find((z) => z.ml === picked.ml)) || usual;
  const { ml, price, stock } = size;
  const inBag = useCart((c) => c.lines.find((l) => l.slug === product.slug && l.ml === ml)?.qty ?? 0);

  const w = wide ? 737 * u : W * (mode === "tablet" ? 0.58 : 0.7);
  const h = wide ? 1112 * u : w * 1.46;
  const cx = wide ? 937 * X : W / 2;
  const cy = wide ? 690 * u : w * 0.24 + 56 + h / 2;
  const off = wide ? 24 * u : 4;
  const rx = w / 2 + off;
  const ry = h / 2 + off;
  const d = `M${w / 2},${h / 2 + ry}A${rx},${ry} 0 1 1 ${w / 2},${h / 2 - ry}A${rx},${ry} 0 1 1 ${w / 2},${h / 2 + ry}`;
  // Fit the name into just under half of the ellipse. Cinzel capitals average about .68em.
  const length = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
  const nameSize = Math.max(11, Math.min((wide ? 74 : 38) * (wide ? u : W / 390), w * 0.115, (length * 0.46) / (product.name.length * 0.72)));
  const frame = photoFrame(product);
  const colWidth = Math.max(265, 400 * u);
  const thumb = wide ? Math.min(Math.max(36, 75 * u), (colWidth - 60) / 5) : Math.min(56, (W - 2 * side - 56) / 5);
  const t = (duration: number, delay = 0, curve = ease.soft) => (still ? { duration: 0 } : { duration, delay, ease: curve });

  return (
    <div className={s.item} style={{ minHeight: wide ? H : undefined }}>
      <motion.div
        className={s.big}
        style={{ left: cx - w / 2, top: cy - h / 2, width: w, height: h }}
        initial={{ y: 0.6 * H }}
        animate={{ y: 0 }}
        transition={t(1.02, 0, ease.drop)}
      >
        <AnimatePresence mode="wait">
          <motion.div key={product.slug} className={s.bigTurn} initial={{ scaleY: 0.2 }} animate={{ scaleY: 1 }} exit={{ scaleY: 0.012 }} transition={t(0.3)}>
            <span className={s.disc} style={{ background: frame.tint }}>
              <Image src={productImage(product)} unoptimized={isRemote(productImage(product))} alt={`Sample photograph, not the actual ${product.name} bottle`} fill sizes={wide ? "55vw" : "80vw"} preload style={{ transform: frame.transform }} />
            </span>
          </motion.div>
        </AnimatePresence>
        <svg className={s.name} aria-hidden>
          <defs>
            <path id="orvel-big" d={d} />
          </defs>
          <text style={{ fontSize: nameSize }} textAnchor="middle">
            <motion.textPath key={product.slug} href="#orvel-big" initial={{ startOffset: "0%" }} animate={{ startOffset: "50%" }} transition={t(0.95, 0.3, ease.arc)}>
              {product.name.toUpperCase()}
            </motion.textPath>
          </text>
        </svg>
      </motion.div>

      <motion.div
        className={s.col}
        style={
          wide
            ? { marginLeft: side, width: colWidth, fontSize: Math.max(12, 17 * u), paddingTop: 72 * u }
            : { fontSize: mode === "tablet" ? 17 : 14, paddingTop: cy + h / 2 + 24, paddingInline: side }
        }
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={t(0.38, 0.42)}
      >
        <p className={s.path}>
          {product.family} * {allNotes(product)[0]} * {brand.name}
        </p>
        <div className={s.row}>
          <p className={s.price} style={{ fontSize: wide ? Math.max(30, 56 * u) : 40 }} aria-live="polite">
            {money(price)}
          </p>
          <button type="button" className={s.add} disabled={inBag >= stock} onClick={() => add(product, ml)}>
            {stock < 1 ? "Out of stock" : inBag >= stock ? "All in your bag" : "Add to cart"}
          </button>
        </div>
        <p className={s.tbc}>Price to be confirmed · Sample image</p>
        <h3>Select size</h3>
        <div className={s.sizes} role="group" aria-label="Size">
          {product.sizes.map((z) => (
            <button key={z.ml} type="button" aria-pressed={z.ml === ml} disabled={z.stock < 1} onClick={() => setPicked({ slug: product.slug, ml: z.ml })}>
              {z.ml} ml{z.stock < 1 && " · Out of stock"}
            </button>
          ))}
        </div>
        <hr />
        <h3>Notes</h3>
        <p className={s.notes}>
          {allNotes(product).map((n) => (
            <span key={n}>{n}</span>
          ))}
        </p>
        <hr />
        <p className={s.copy}>{product.description}</p>
        <div className={s.thumbs} role="group" aria-label="Other scents">
          {products
            .filter((p) => p.slug !== product.slug)
            .slice(0, 5)
            .map((p) => (
              <button key={p.slug} type="button" aria-label={p.name} style={{ width: thumb, height: (thumb * 107) / 75, background: photoFrame(p).tint }} onClick={() => onSwitch(p.slug)}>
                <span>
                  <Image src={productImage(p)} unoptimized={isRemote(productImage(p))} alt="" fill sizes="80px" style={{ transform: photoFrame(p).transform }} />
                </span>
              </button>
            ))}
        </div>
        <h3 className={s.accent}>Delivery</h3>
        <p className={s.copy}>To be confirmed with the company before launch.</p>
        <Link className={s.more} href={`/product/${product.slug}`}>
          Full details
        </Link>
      </motion.div>

      <button type="button" className={s.back} style={{ left: side, top: wide ? 22 * u : 16 }} onClick={onBack}>
        ← Back
      </button>
    </div>
  );
}
