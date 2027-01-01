/** Geometry and timing of the ORVEL section. Sizes are measured from the pinned stage. */

export type Mode = "wide" | "tablet" | "phone";
export type Rect = { x: number; y: number; w: number; h: number }; // x and y are the centre
export type Layout = ReturnType<typeof measure>;

export function measure(W: number, H: number) {
  const mode: Mode = W / H >= 1.12 ? "wide" : W >= 600 ? "tablet" : "phone";
  const u = mode === "wide" ? Math.min(W / 1440, H / 848) : 1;
  const X = W / 1440;
  const k = Math.min(W / 768, H / 850);
  const words =
    mode === "wide"
      ? { wordSize: 114 * u, gap: 119 * u, wordY: 0.44 * H }
      : mode === "tablet"
        ? { wordSize: 70 * k, gap: 80 * k, wordY: 0.47 * H }
        : { wordSize: Math.min(66, W * 0.17), gap: 66, wordY: 0.46 * H };
  return {
    W, H, u, X, k, mode, ...words,
    side: mode === "wide" ? 52 * X : mode === "tablet" ? 36 : 20,
    headY: mode === "wide" ? 100 * u : mode === "tablet" ? 92 : 80,
    filterBottom: Math.max(8, H * 0.0585 - 22),
  };
}

/** The two ovals beside the category words. */
export function pairRect(L: Layout, side: number): Rect {
  const { W, H, u, X, k, mode } = L;
  if (mode === "wide") return { x: (side ? 1226 : 216) * X, y: 0.48 * H, w: 318 * u, h: 480 * u };
  if (mode === "tablet") return { x: (side ? 0.848 : 0.152) * W, y: (side ? 0.6 : 0.36) * H, w: 198 * k, h: 299 * k };
  const top = L.wordY - L.gap - L.wordSize / 2;
  const bottom = L.wordY + L.gap + L.wordSize / 2;
  const filterTop = H - L.filterBottom - 44;
  const h = Math.max(96, Math.min(0.72 * W, top - 20, filterTop - bottom - 16));
  return { x: (side ? 0.7 : 0.3) * W, y: side ? bottom + 4 + h / 2 : top - 4 - h / 2, w: h * 0.6625, h };
}

// Wide grid, in the 1440 x 848 design space: [centre x, centre y, width, height].
const SLOTS = [[258, 342, 218, 305], [1248, 595, 258, 361], [591, 510, 266, 372], [936, 402, 242, 330], [156, 664, 197, 277], [905, 995, 236, 330], [560, 1078, 250, 345], [1215, 1130, 240, 332]];

export function slots(L: Layout, n: number): Rect[] {
  const { W, u, X, mode } = L;
  if (mode === "wide") {
    const at = ([x, y, w, h]: number[]) => ({ x: x * X, y: y * u, w: w * u, h: h * u });
    if (n === 1) return [at([720, 530, 282, 390])];
    if (n === 2) return [at(SLOTS[2]), at(SLOTS[3])];
    // Past eight, the same arrangement starts again further down.
    return Array.from({ length: n }, (_, i) => {
      const [x, y, w, h] = SLOTS[i % SLOTS.length];
      return at([x, y + 1180 * Math.floor(i / SLOTS.length), w, h]);
    });
  }
  const cols = mode === "tablet" ? [0.175, 0.5, 0.825] : [0.27, 0.73];
  const w = W * (mode === "tablet" ? 0.235 : 0.355);
  const h = w * 1.42;
  const lift = h * (mode === "tablet" ? 0.42 : 0.45);
  const top = L.headY + (mode === "tablet" ? 92 : 84) + h / 2;
  const pitch = h + (mode === "tablet" ? 88 : 80);
  return Array.from({ length: n }, (_, i) => {
    const c = i % cols.length;
    return { x: cols[c] * W, y: top + Math.floor(i / cols.length) * pitch + (c === 1 ? lift : 0), w, h };
  });
}

export const gridHeight = (L: Layout, rects: Rect[]) => Math.max(L.H, ...rects.map((r) => r.y + r.h / 2 + 140));

type Curve = [number, number, number, number];
export const ease = {
  drop: [0.66, 0.02, 0.01, 0.98] as Curve,
  panel: [0.56, 0.18, 0.1, 0.69] as Curve,
  up: [0.63, 0.13, 0.01, 0.85] as Curve,
  slide: [0.66, 0, 0, 1] as Curve,
  name: [0.42, 0.08, 0.16, 1] as Curve,
  arc: [0.45, 0, 0, 1] as Curve,
  word: [0.2, 0.34, 0.3, 1] as Curve,
  pair: [0.72, 0, 0.12, 1] as Curve,
  soft: [0.4, 0.1, 0.1, 1] as Curve,
};
