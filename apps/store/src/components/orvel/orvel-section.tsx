"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import localFont from "next/font/local";
import { AnimatePresence, motion, useInView, useReducedMotion, type Variants } from "motion/react";
import { allNotes, type Product } from "@/data/products";
import { ease, gridHeight, measure, pairRect, slots, type Layout, type Rect } from "./layout";
import { Oval } from "./oval";
import { ItemView } from "./item-view";
import { Ring } from "./ring";
import s from "./orvel.module.css";

const cinzel = localFont({ src: "./fonts/cinzel.woff2", weight: "500", variable: "--orvel-display", display: "swap" });
const hanken = localFont({ src: "./fonts/hanken.woff2", weight: "500", variable: "--orvel-body", display: "swap" });

/** One big word and its products, newest first. The first two stand beside the word. */
type Group = { word: string; products: Product[] };
type Filter = string; // "All" or a family
type View = "cat" | "grid" | "item";
/** Why the ovals last moved, which decides how they come and go. */
type Move = { reason: "step" | "open" | "filter" | "panel"; dir: number };

const HEADER = 73; // the site header: 4.5rem and its border

/** The four notes that most of these products share. */
function topNotes(products: Product[]) {
  const count = new Map<string, number>();
  for (const p of products) for (const n of new Set(allNotes(p))) count.set(n, (count.get(n) ?? 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n]) => n);
}

/** The filter has "All" in the middle, between the second and third family. */
const filtersOf = (groups: Group[]) => {
  const [, , left, right] = groups.map((g) => g.word);
  return [left, "All", right].filter((f): f is string => !!f);
};

function list(groups: Group[], cat: number, filter: Filter, tag: string | null): Product[] {
  const own = groups[cat].products;
  if (tag) return own.filter((p) => allNotes(p).includes(tag));
  return filter === "All" ? own : (groups.find((g) => g.word === filter)?.products ?? []);
}

export function Orvel({ groups }: { groups: Group[] }) {
  const wrap = useRef<HTMLElement>(null);
  const probe = useRef<HTMLDivElement>(null);
  const still = useReducedMotion() ?? false;
  const filters = filtersOf(groups);
  const everything = [...new Map(groups.flatMap((g) => g.products).map((p) => [p.slug, p])).values()];
  const [L, setL] = useState<Layout | null>(null);
  const [view, setView] = useState<View>("cat");
  const [cat, setCat] = useState(0);
  const [filter, setFilter] = useState<Filter>("All");
  const [tag, setTag] = useState<string | null>(null);
  const [slug, setSlug] = useState("");
  const [from, setFrom] = useState<"cat" | "grid">("cat");
  const [move, setMove] = useState<Move>({ reason: "step", dir: 1 });
  const [epoch, setEpoch] = useState(0); // new epoch: a fresh set of ovals
  const [panels, setPanels] = useState(0); // new panel: the view slides up over the last one
  const opening = useRef<ReturnType<typeof setTimeout>>(undefined);
  const seen = useInView(wrap, { once: true, margin: "0px 0px -30% 0px" });

  useLayoutEffect(() => {
    const read = () => {
      const W = document.documentElement.clientWidth;
      const H = Math.max(300, (probe.current?.offsetHeight ?? innerHeight) - HEADER);
      setL((old) => (old && old.W === W && old.H === H ? old : measure(W, H)));
    };
    read();
    addEventListener("resize", read);
    return () => removeEventListener("resize", read);
  }, []);

  const pinned = view === "cat" && !still;
  const stepLength = L ? Math.max(320, L.H * 0.65) : 0;

  // Scroll position picks the category. Nothing here blocks or redirects scrolling.
  useEffect(() => {
    if (!pinned || !L) return;
    const onScroll = () => {
      if (!wrap.current) return; // the page is being left
      const top = wrap.current.getBoundingClientRect().top;
      const next = Math.min(groups.length - 1, Math.max(0, Math.round((HEADER - top) / stepLength)));
      if (next === cat) return;
      clearTimeout(opening.current);
      setMove({ reason: "step", dir: Math.sign(next - cat) });
      setEpoch((e) => e + 1);
      setCat(next);
    };
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    return () => removeEventListener("scroll", onScroll);
  }, [pinned, L, stepLength, cat, groups.length]);

  /** Put the page where the new view begins. */
  const scrollHome = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (scrollHome.current === null || !wrap.current) return;
    const top = wrap.current.getBoundingClientRect().top + scrollY - HEADER;
    scrollTo({ top: top + scrollHome.current, behavior: "instant" });
    scrollHome.current = null;
  }, [view]);

  const openGrid = (index: number, next: Filter = "All") => {
    clearTimeout(opening.current);
    const go = () => {
      scrollHome.current = 0;
      setMove({ reason: "open", dir: 1 });
      setFilter(next);
      setTag(null);
      setView("grid");
    };
    if (index === cat || still) {
      setCat(index);
      go();
    } else {
      // Bring the chosen word to the centre first, then open it. The page moves with it,
      // so the scroll position and the category stay in step.
      const sectionTop = wrap.current!.getBoundingClientRect().top + scrollY - HEADER;
      scrollTo({ top: sectionTop + index * stepLength, behavior: "instant" });
      setMove({ reason: "step", dir: Math.sign(index - cat) });
      setEpoch((e) => e + 1);
      setCat(index);
      opening.current = setTimeout(go, 900);
    }
  };
  useEffect(() => () => clearTimeout(opening.current), []);

  const openItem = (next: string) => {
    clearTimeout(opening.current);
    scrollHome.current = 0;
    setSlug(next);
    setFrom(view === "grid" ? "grid" : "cat");
    setView("item");
  };

  const back = useCallback(() => {
    const target = view === "item" ? from : "cat";
    if (view === "cat") return;
    scrollHome.current = target === "cat" && !still ? cat * stepLength : 0;
    setMove({ reason: "panel", dir: 1 });
    setPanels((p) => p + 1);
    if (target === "cat") {
      setFilter("All");
      setTag(null);
    }
    setView(target);
  }, [view, from, cat, stepLength, still]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || document.querySelector('[role="dialog"]')) return;
      const box = wrap.current?.getBoundingClientRect();
      if (box && box.bottom > HEADER && box.top < innerHeight) back();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [back]);

  const refilter = (next: Filter, nextTag: string | null) => {
    const order = filters.indexOf(next);
    setMove({ reason: "filter", dir: nextTag || order >= filters.indexOf(filter) ? -1 : 1 });
    setFilter(next);
    setTag(nextTag);
  };

  const chooseFilter = (next: Filter) => {
    if (view === "grid") refilter(next, null);
    else if (next !== "All") openGrid(groups.findIndex((c) => c.word === next), next);
  };

  const fonts = `${cinzel.variable} ${hanken.variable}`;
  const shown = list(groups, cat, filter, tag);
  const viewed = everything.find((p) => p.slug === slug);
  const rects = L ? slots(L, shown.length) : [];
  const height = !L || view === "item" ? undefined : view === "grid" ? gridHeight(L, rects) : L.H;
  const wrapHeight = !L ? "100svh" : pinned ? L.H + stepLength * (groups.length - 0.5) : undefined;

  return (
    <section ref={wrap} className={`${s.root} ${fonts}`} style={{ height: wrapHeight }} aria-label="Fragrance collection">
      <div ref={probe} className={s.probe} aria-hidden />
      <h2 className="sr-only">The collection in ovals</h2>
      {L && still && view === "cat" && <StillCategories L={L} groups={groups} onOpen={openItem} onCategory={openGrid} />}
      {L && !(still && view === "cat") && (
        <div className={`${s.stage} ${pinned ? s.pinned : ""}`} style={{ height }}>
          <AnimatePresence>
            {view === "item" && viewed && (
              <motion.div
                key="item"
                className={s.drop}
                initial={still ? false : { y: -L.H }}
                animate={{ y: 0 }}
                exit={{ opacity: 1, transition: { duration: still ? 0 : 0.7 } }}
                transition={{ duration: 0.94, ease: ease.drop }}
              >
                <motion.div initial={still ? false : { y: L.H }} animate={{ y: 0 }} transition={{ duration: 0.94, ease: ease.drop }}>
                  <ItemView L={L} product={viewed} others={everything} still={still} onSwitch={setSlug} onBack={back} />
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
          {view !== "item" && (
            <Board
              groups={groups}
              filters={filters}
              key={panels}
              L={L}
              view={view}
              cat={cat}
              epoch={epoch}
              move={move}
              shown={shown}
              rects={rects}
              filter={filter}
              tag={tag}
              still={still}
              seen={seen}
              rise={panels > 0}
              onCategory={openGrid}
              onOpen={openItem}
              onTag={(t) => refilter("All", tag === t ? null : t)}
              onFilter={chooseFilter}
              onBack={back}
            />
          )}
          <Ring area={wrap} />
        </div>
      )}
    </section>
  );
}

type BoardProps = {
  groups: Group[];
  filters: Filter[];
  L: Layout;
  view: "cat" | "grid";
  cat: number;
  epoch: number;
  move: Move;
  shown: Product[];
  rects: Rect[];
  filter: Filter;
  tag: string | null;
  still: boolean;
  seen: boolean;
  rise: boolean;
  onCategory: (index: number, filter?: Filter) => void;
  onOpen: (slug: string) => void;
  onTag: (tag: string) => void;
  onFilter: (filter: Filter) => void;
  onBack: () => void;
};

const at = (r: Rect, dx = 0, dy = 0) => ({ x: r.x - r.w / 2 + dx, y: r.y - r.h / 2 + dy, width: r.w, height: r.h });

/** Views 1 and 2: the words or the heading, the line, the ovals and the filter. */
function Board({ groups, filters, L, view, cat, epoch, move, shown, rects, filter, tag, still, seen, rise, onCategory, onOpen, onTag, onFilter, onBack }: BoardProps) {
  const { W, H, mode } = L;
  const grid = view === "grid";
  const words = useRef<(HTMLButtonElement | null)[]>([]);
  const [widths, setWidths] = useState<number[]>([]);
  useLayoutEffect(() => {
    const read = () => setWidths(words.current.map((w) => w?.offsetWidth ?? 0));
    read();
    document.fonts.ready.then(read);
  }, [L.wordSize, grid]);

  const t = (duration: number, delay = 0, curve = ease.soft) => (still ? { duration: 0 } : { duration, delay, ease: curve });
  const gap = grid ? 0 : (widths[cat] ?? 0) / 2 + 0.3 * L.wordSize;
  const x0 = L.side * 0.62;
  const half = W / 2 - x0;
  const lineScale = Math.max(0, Math.min(1, (half - gap) / half)) * (seen ? 1 : 0);

  const pair = groups[cat].products.slice(0, 2);
  const ovals = grid
    ? shown.map((p, i) => ({ p, rect: rects[i], side: 0, place: i }))
    : pair.map((p, i) => ({ p, rect: pairRect(L, i), side: mode === "phone" ? (i ? -1 : 1) : 0, place: i }));

  const variants = (rect: Rect, place: number): Variants => {
    const flip = place ? -1 : 1;
    return {
      from: (m: Move = move) => {
        if (still) return at(rect);
        if (m.reason === "filter") return at(rect, -m.dir * W * 1.1);
        if (m.reason === "open") return at(rect, 0, 0.94 * H);
        if (m.reason === "panel") return grid ? at(rect) : at(rect, 0, -flip * 0.56 * H);
        return at(rect, 0, flip * m.dir * 1.22 * H);
      },
      rest: seen ? at(rect) : at(rect, 0, -flip * 0.56 * H),
      gone: (m: Move = move) => {
        if (still) return { opacity: 0, transition: { duration: 0 } };
        if (m.reason === "filter") return at(rect, m.dir * W * 1.1);
        if (m.reason === "open") return { opacity: 0, transition: { duration: 0.2 } };
        return at(rect, 0, -flip * m.dir * 1.22 * H);
      },
    };
  };
  const timing =
    move.reason === "step" ? t(1.27, 0.17, ease.pair) : move.reason === "filter" ? t(1.12, 0, ease.slide) : move.reason === "panel" ? t(1.1) : t(0.98, 0.24, ease.slide);

  return (
    <motion.div
      className={s.board}
      initial={rise && !still ? { y: H, backgroundColor: "#a58d80" } : false}
      animate={{ y: 0, backgroundColor: "#f7f2ef" }}
      transition={t(0.68, 0, ease.panel)}
    >
      <motion.div className={s.line} aria-hidden initial={false} animate={{ y: grid ? L.headY : L.wordY }} transition={t(0.6, grid ? 0.24 : 0, ease.up)}>
        <motion.i style={{ left: x0, width: half, originX: 0 }} initial={false} animate={{ scaleX: lineScale }} transition={t(0.66, 0, ease.word)} />
        <motion.i style={{ left: W / 2, width: half, originX: 1 }} initial={false} animate={{ scaleX: lineScale }} transition={t(0.66, 0, ease.word)} />
      </motion.div>

      <AnimatePresence initial={false}>
        {!grid && (
          <motion.div key="words" className={s.words} exit={{ opacity: 0 }} transition={t(0.55)}>
            {groups.map((c, i) => {
              // Words that would run into the filter or off the stage wait out of sight.
              const y = L.wordY + (i - cat) * L.gap;
              const fits = y - L.wordSize / 2 > 0 && y + L.wordSize / 2 < H - L.filterBottom - 44;
              const near = mode !== "phone" || Math.abs(i - cat) <= 1;
              return (
              <motion.button
                key={c.word}
                ref={(el) => {
                  words.current[i] = el;
                }}
                type="button"
                aria-current={i === cat || undefined}
                onClick={() => onCategory(i)}
                style={{ fontSize: L.wordSize, pointerEvents: fits && near ? undefined : "none" }}
                initial={false}
                animate={{ x: W / 2 - (widths[i] ?? 0) / 2, y: L.wordY + (i - cat) * L.gap - L.wordSize / 2, opacity: seen && fits && near ? 1 : 0 }}
                tabIndex={fits && near ? 0 : -1}
                transition={t(0.66, 0, ease.word)}
              >
                {c.word}
              </motion.button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>

      {grid && (
        <div className={s.head} style={{ height: L.headY + 60 }}>
          <button type="button" className={s.back} style={{ left: L.side, top: mode === "wide" ? 40 * L.u : 22 }} onClick={onBack}>
            ← Back
          </button>
          <div className={s.titleMask} style={{ top: (mode === "wide" ? 62 * L.u : L.headY - 34) - 14 }}>
            <motion.h3 initial={still ? false : { y: "105%" }} animate={{ y: 0 }} transition={t(0.4, 0.62)}>
              {groups[cat].word}
            </motion.h3>
          </div>
          <motion.div
            className={s.subs}
            role="group"
            aria-label="Sub-filters"
            style={{ top: L.headY + 10, gap: mode === "wide" ? 46 * L.u : mode === "tablet" ? 34 : 14, fontSize: mode === "phone" ? 11.5 : 15 }}
            initial={still ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={t(0.3, 0.6)}
          >
            {topNotes(groups[cat].products).map((sub) => (
              <button key={sub} type="button" aria-pressed={tag === sub} onClick={() => onTag(sub)}>
                {sub}
              </button>
            ))}
          </motion.div>
        </div>
      )}

      <AnimatePresence custom={move}>
        {ovals.map(({ p, rect, side, place }) => (
          <Oval
            key={`${epoch}-${p.slug}`}
            L={L}
            product={p}
            rect={rect}
            side={side}
            variants={variants(rect, place)}
            transition={timing}
            still={still}
            onOpen={() => onOpen(p.slug)}
            quickView={grid}
          />
        ))}
      </AnimatePresence>
      {grid && !shown.length && <p className={s.empty}>Nothing matches yet.</p>}

      <div className={s.filterTrack}>
        <FilterBar L={L} filters={filters} active={filter} onChange={onFilter} still={still} />
      </div>
    </motion.div>
  );
}

function FilterBar({ L, filters, active, onChange, still }: { L: Layout; filters: Filter[]; active: Filter; onChange: (f: Filter) => void; still: boolean }) {
  return (
    <div className={s.filter} role="group" aria-label="Filter by family" style={{ bottom: L.filterBottom, gap: L.mode === "wide" ? 32 * L.u : L.mode === "tablet" ? 24 : 8 }}>
      {filters.map((f) => (
        <button key={f} type="button" aria-pressed={f === active} onClick={() => onChange(f)}>
          {f === active && <motion.span layoutId="orvel-pill" className={s.pill} transition={still ? { duration: 0 } : { duration: 0.6, ease: ease.slide }} />}
          {f}
        </button>
      ))}
    </div>
  );
}

/** Reduced motion: every category in normal flow, nothing pinned. */
function StillCategories({ L, groups, onOpen, onCategory }: { L: Layout; groups: Group[]; onOpen: (slug: string) => void; onCategory: (i: number) => void }) {
  const w = Math.min(260, L.W * 0.38);
  return (
    <div className={s.flow}>
      {groups.map((c, i) => (
        <div key={c.word}>
          <button type="button" className={s.flowWord} onClick={() => onCategory(i)}>
            {c.word}
          </button>
          <div className={s.flowPair} style={{ height: w * 1.5 + 70 }}>
            {c.products.slice(0, 2).map((product, side) => {
              const rect = { x: L.W * (side ? 0.72 : 0.28), y: w * 0.75 + 10, w, h: w * 1.5 };
              return (
                <Oval key={product.slug} L={L} product={product} rect={rect} variants={{ from: at(rect), rest: at(rect), gone: at(rect) }} transition={{ duration: 0 }} still onOpen={() => onOpen(product.slug)} />
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
