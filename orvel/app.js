"use strict";
/* ---------- data ---------- */
const P = [
  ["Garden Rose and Pale Musk","floral",220,"rose","Rose,Musk,Pear","A clear morning rose,/still cool from the night,/resting on pale musk/and a little green pear.",1.2,0,-.03],
  ["Split Cedar and Dry Amber","woody",280,"cedar","Cedar,Amber,Resin","Dry cedar, freshly split,/warmed by slow amber/and a thread of resin/that stays until evening.",1.1,0,-.01],
  ["Dusk Iris and Cold Slate","floral",240,"iris","Iris,Slate,Smoke","Powdered iris at dusk/over cool, wet slate,/with a faint line of smoke/to keep it quiet.",1.2,.02,-.03],
  ["Bitter Orange and Honey","citrus",200,"orange","Orange,Honey,Clove","Bitter orange peel,/bright for the first hour,/then slowly rounded out/by honey and soft clove.",1.2,0,-.02],
  ["Sun-Ripened Fig and Cedar","floral",260,"fig,rose,cedar","Fig,Cedar,Rose","A lush, earthed floral/where sun-ripened fig melts/into warm cedar, softened/by a quiet rose.",1.2,0,-.02],
  ["Soft Peony and Pink Salt","floral",230,"peony","Peony,Salt,Lychee","Full peony petals/lifted by a pinch of salt,/sweet only at the edges,/clean all the way down.",1.2,-.02,-.02],
  ["Wild Violet and Wet Stone","floral",290,"violet","Violet,Stone,Moss","Wild violets after rain,/growing close to stone,/with dark moss below/and cold air above.",1.2,0,-.02],
  ["Warm Sandalwood and Milk","woody",270,"sandalwood","Sandalwood,Milk,Tonka","Creamy sandalwood/stirred into warm milk,/with a grain of tonka./Close to the skin.",1.2,.03,-.02],
  ["Smoked Vetiver and Earth","woody",250,"vetiver","Vetiver,Earth,Pepper","Roots pulled from dry earth,/smoked over a low fire/and finished with pepper./Deep, but never heavy.",1.16,.02,-.06],
  ["Lemon Grove and Sea Light","citrus",210,"lemon","Lemon,Salt,Thyme","A lemon grove at noon,/with the sea just behind it./Sharp peel, salted air/and a touch of thyme.",1.2,.02,-.04],
  ["Neroli Blossom Body Oil","oils",160,"neroli","Neroli,Almond,Tea","White neroli blossom/pressed into almond oil./Warm it in your hands,/then let it settle.",1.16,.04,0],
  ["Black Vanilla and Silk Oil","oils",180,"vanilla","Vanilla,Silk,Rum","Black vanilla pods/steeped for ninety days/in a light, dry oil/that feels like silk.",1.2,-.02,-.05],
].map(([name, family, price, tags, notes, copy, zoom, x, y], i) =>
  ({ i, name, family, price, tags: tags.split(","), notes: notes.split(","), copy: copy.split("/"), zoom, x, y }));

const C = [
  ["New In",2,6,"iris,violet,fig,lemon"],["Gifts",4,5,"fig,peony,rose,vanilla"],["Floral",0,1,"rose,iris,peony,violet"],
  ["Woody",7,8,"cedar,vetiver,fig,sandalwood"],["Citrus",3,9,"orange,lemon,neroli"],["Oils",10,11,"neroli,vanilla,rose,cedar"],
].map(([word, l, r, subs]) => ({ word, pair: [l, r], subs: subs.split(",") }));

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; parent && parent.appendChild(e); return e; };
const svgEl = (tag, parent) => { const e = document.createElementNS("http://www.w3.org/2000/svg", tag); parent.appendChild(e); return e; };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const still = () => motion.matches;
const money = n => "$" + n;

/* ---------- curves and one shared ticker ---------- */
function bezier(x1, y1, x2, y2) {
  const f = (t, a, b) => ((1 - 3 * b + 3 * a) * t + (3 * b - 6 * a)) * t * t + 3 * a * t;
  return x => {
    if (x <= 0 || x >= 1) return clamp(x, 0, 1);
    let lo = 0, hi = 1, t = x;
    for (let i = 0; i < 24; i++) { f(t, x1, x2) < x ? lo = t : hi = t; t = (lo + hi) / 2; }
    return f(t, y1, y2);
  };
}
const E = {
  lin: x => x,
  drop: bezier(.66,.02,.01,.98), panel: bezier(.56,.18,.1,.69), up: bezier(.63,.13,.01,.85), slide: bezier(.66,0,0,1),
  name: bezier(.42,.08,.16,1), arc: bezier(.45,0,0,1), word: bezier(.2,.34,.3,1), pair: bezier(.72,0,.12,1),
  soft: bezier(.4,.1,.1,1), close: bezier(.5,.05,.6,1), rise: bezier(.45,.1,.1,1), out: bezier(0,0,.58,1),
  expIn: x => (Math.exp(5.3 * (x - 1)) - Math.exp(-5.3)) / (1 - Math.exp(-5.3)),
  expOut: x => (1 - Math.exp(-6.4 * x)) / (1 - Math.exp(-6.4)),
};
const tweens = new Map();
let tweenId = 0;
/** Runs update(easedProgress). A new tween with the same key replaces the old one. */
function tween(key, dur, delay, ease, update) {
  key = key || "t" + ++tweenId;
  tweens.get(key)?.resolve();
  tweens.delete(key);
  return new Promise(resolve => {
    if (still()) { update(1); return resolve(); }
    update(ease(0));
    tweens.set(key, { start: performance.now() + delay * 1000, dur: dur * 1000, ease, update, resolve });
  });
}
const cancel = key => { tweens.get(key)?.resolve(); tweens.delete(key); };
const wait = s => new Promise(r => still() ? r() : setTimeout(r, s * 1000));

/* ---------- layout ---------- */
let L;
function measure() {
  const W = innerWidth, H = innerHeight;
  const mode = W / H >= 1.12 ? "wide" : W >= 600 ? "tablet" : "phone";
  const u = mode === "wide" ? Math.min(W / 1440, H / 848) : 1;
  const X = W / 1440;
  const fs = mode === "wide" ? Math.max(12, 24 * u) : mode === "tablet" ? 17 : 14;
  L = { W, H, u, X, mode, fs, side: mode === "wide" ? 52 * X : mode === "tablet" ? 36 : 20 };
  L.navY = mode === "wide" ? Math.max(20, 40 * u) : mode === "tablet" ? 36 : 28;
  L.headY = mode === "wide" ? 100 * u : mode === "tablet" ? 104 : 84;
  if (mode === "wide") Object.assign(L, { wordSize: 114 * u, gap: 119 * u, wordY: .402 * H });
  else if (mode === "tablet") { const k = Math.min(W / 768, H / 850); Object.assign(L, { k, wordSize: 70 * k, gap: 80 * k, wordY: .47 * H }); }
  else Object.assign(L, { wordSize: Math.min(66, W * .17), gap: 66, wordY: .482 * H });
  L.filterY = H * (1 - .0585);
}

/* ---------- lines ---------- */
function setLine(line, y, gap = 0, grow = 1) {
  const x0 = L.side * .62, half = L.W / 2 - x0, [a, b] = line.children;
  const k = clamp((half - gap) / half, 0, 1) * grow;
  Object.assign(a.style, { left: x0 + "px", width: half + "px", transform: `scaleX(${k})` });
  Object.assign(b.style, { left: L.W / 2 + "px", width: half + "px", transform: `scaleX(${k})` });
  line.style.transform = `translateY(${y}px)`;
}

/* ---------- the oval ---------- */
let uid = 0, lastPointer = "mouse";
addEventListener("pointerdown", e => lastPointer = e.pointerType, true);
const turned = new Set();

class Oval {
  constructor(parent, i, opts = {}) {
    this.opts = { price: true, hover: true, ...opts };
    this.cx = this.cy = 0; this.face = 0; this.sy = 1; this.nameP = 0; this.id = "p" + ++uid;
    const e = this.el = el(this.opts.hover ? "button" : "div", "oval", parent);
    if (this.opts.hover) e.type = "button";
    const disc = this.disc = el("span", "disc", e);
    this.front = el("span", "ph front", disc);
    this.back = el("span", "ph back", disc);
    this.cost = this.opts.price ? el("span", "cost", e) : null;
    this.svg = svgEl("svg", e);
    this.path = svgEl("path", svgEl("defs", this.svg));
    this.path.id = this.id;
    this.text = svgEl("text", this.svg);
    this.tp = svgEl("textPath", this.text);
    this.tp.setAttribute("href", "#" + this.id);
    if (this.opts.hover) {
      this.fam = el("span", "fam", e); this.famText = el("span", "", this.fam);
      e.addEventListener("pointerenter", ev => ev.pointerType === "mouse" && this.hover(true));
      e.addEventListener("pointerleave", ev => ev.pointerType === "mouse" && this.hover(false));
      e.addEventListener("focus", () => e.matches(":focus-visible") && this.hover(true));
      e.addEventListener("blur", () => this.hover(false));
      e.addEventListener("click", () => {
        if (busy) return;
        // Touch: the first tap shows the scent, the second opens it.
        if (lastPointer === "touch" && !turned.has(this)) { [...turned].forEach(o => o.hover(false)); this.hover(true); return; }
        this.opts.open(this.p.i);
      });
    }
    this.set(i);
  }
  set(i) {
    const p = this.p = P[i], big = this.opts.big;
    const cell = i % 4, pos = `${(cell % 2) * 100}% ${Math.floor(cell / 2) * 100}%`, sheet = Math.floor(i / 4) + 1;
    const photo = (node, src, size, position, zoom, x, y) => Object.assign(node.style,
      { backgroundImage: `url(assets/${src}.webp)`, backgroundSize: size, backgroundPosition: position, transform: `translate(${x * 100}%, ${y * 100}%) scale(${zoom})` });
    if (big && i === 4) photo(this.front, "hero", "100% 100%", "0 0", 1.04, 0, -.02);
    else photo(this.front, "b" + sheet, "200% 200%", pos, p.zoom, p.x, p.y);
    photo(this.back, "i" + sheet, "200% 200%", pos, 1.04, 0, .02);
    if (this.cost) this.cost.textContent = money(p.price);
    this.tp.textContent = p.name.toUpperCase();
    if (this.famText) this.famText.textContent = p.family;
    if (this.opts.hover) this.el.setAttribute("aria-label", `${p.name}, ${money(p.price)}`);
    if (this.w) this.curve();
    return this;
  }
  size(w, h) {
    this.w = this.cw = w; this.h = this.ch = h;
    this.el.style.width = w + "px"; this.el.style.height = h + "px";
    this.curve(); this.apply();
    return this;
  }
  /** Builds the ellipse the name travels on: from the bottom, clockwise up the left and over the top. */
  curve() {
    const { w, h } = this, big = this.opts.big, u = L.mode === "wide" ? L.u : L.W / (L.mode === "tablet" ? 768 : 390);
    const off = (big ? 24 : 17) * u;
    const rx = w / 2 + off, ry = h / 2 + off, cx = w / 2, cy = h / 2;
    this.path.setAttribute("d", `M${cx},${cy + ry}A${rx},${ry} 0 1 1 ${cx},${cy - ry}A${rx},${ry} 0 1 1 ${cx},${cy + ry}`);
    this.len = this.path.getTotalLength();
    let size = Math.max(11, Math.min((big ? 74 : 38) * u, big ? w * .115 : w * .16));
    this.text.style.fontSize = size + "px";
    let t = this.text.getComputedTextLength();
    const max = this.len * (big ? .46 : .74);
    if (t > max) { size = Math.max(11, size * max / t); this.text.style.fontSize = size + "px"; t = this.text.getComputedTextLength(); }
    this.tlen = t;
    if (this.fam) {
      const fs = Math.max(11, 15 * u);
      Object.assign(this.fam.style, { fontSize: fs + "px", top: -(off + size * .74 + fs * 1.9) + "px", transform: "translateX(-50%)" });
    }
    this.setName(this.nameP);
  }
  at(cx, cy, cw = this.cw, ch = this.ch) { this.cx = cx; this.cy = cy; this.cw = cw; this.ch = ch; this.apply(); return this; }
  apply() {
    const sx = this.cw / this.w, sy = this.ch / this.h;
    this.el.style.transform = `translate3d(${this.cx - this.w / 2}px, ${this.cy - this.h / 2}px, 0) scale(${sx}, ${sy})`;
    if (!this.cost) return;
    // The price keeps its own size, whatever the oval is doing.
    const side = this.opts.side || 0;
    const dx = side ? side * (this.cw / 2 + 8) : 0, dy = side ? 0 : 13 * (L.mode === "wide" ? L.u : 1) + 6 + this.ch / 2;
    const anchor = side > 0 ? "0" : side < 0 ? "-100%" : "-50%";
    this.cost.style.transform = `translate(${dx / sx}px, ${dy / sy}px) scale(${1 / sx}, ${1 / sy}) translate(${anchor}, -50%)`;
    this.cost.style.transformOrigin = "0 0";
  }
  coin(v) { this.sy = v; this.disc.style.transform = `scaleY(${v})`; }
  show(face) { this.face = face; this.front.style.visibility = face ? "hidden" : ""; this.back.style.visibility = face ? "visible" : "hidden"; }
  turnTo(face) {
    const key = this.id + "coin";
    const open = from => tween(key, .42, 0, E.expOut, t => this.coin(lerp(from, 1, t)));
    if (this.face === face) { const from = this.sy; if (from < 1) open(from); else cancel(key); return; }
    if (still()) { this.show(face); this.coin(1); return; }
    const from = this.sy;
    tween(key, .25 * from, 0, E.expIn, t => this.coin(lerp(from, .012, t))).then(() => {
      if (this.want !== face) return;
      this.show(face); open(.2);
    });
  }
  setName(p) {
    this.nameP = p;
    this.tp.setAttribute("startOffset", lerp(-this.tlen, this.len / 2 - this.tlen / 2, p));
    this.svg.style.visibility = p > 0 ? "visible" : "hidden";
  }
  nameTo(target, dur, delay, ease) {
    const from = this.nameP;
    return tween(this.id + "name", dur, delay, ease, t => this.setName(lerp(from, target, t)));
  }
  hover(on) {
    this.want = on ? 1 : 0;
    on ? turned.add(this) : turned.delete(this);
    this.el.style.zIndex = on ? 3 : "";
    this.turnTo(this.want);
    this.nameTo(on ? 1 : 0, on ? .68 : .5, 0, E.name);
    const m = /translateY\(([-\d.]+)%\)/.exec(this.famText.style.transform), from = m ? +m[1] : 105;
    tween(this.id + "fam", .3, on ? .24 : 0, E.out, t => this.famText.style.transform = `translateY(${lerp(from, on ? 0 : 105, t)}%)`);
  }
  calm() { [this.id + "coin", this.id + "name", this.id + "fam"].forEach(cancel); this.want = 0; turned.delete(this); this.show(0); this.coin(1); this.setName(0); if (this.famText) this.famText.style.transform = ""; this.el.style.zIndex = ""; }
  remove() { this.calm(); this.el.remove(); }
}

/* ---------- state ---------- */
const V = { cat: $("#cat"), prod: $("#prod"), item: $("#item") };
const state = { view: "cat", cat: 2, filter: "all", tag: null, item: 4, size: 1, cart: 0, last: null };
let busy = true;

/* ---------- view 1: categories ---------- */
const words = C.map((c, i) => {
  const b = el("button", "", $(".words", V.cat));
  b.type = "button"; b.textContent = c.word;
  b.addEventListener("click", () => openCategory(i));
  return b;
});
let wordPos = state.cat, pair = [], leaving = [];
const halfGap = i => words[i].offsetWidth / 2 + .3 * L.wordSize;

function placeWords(pos, stretch = 1) {
  wordPos = pos;
  words.forEach((w, i) => {
    const d = (i - pos) * L.gap * stretch;
    w.style.transform = `translate(${L.W / 2 - w.offsetWidth / 2}px, ${L.wordY + d - w.offsetHeight / 2}px)`;
    const shown = L.mode !== "phone" || Math.abs(i - pos) < 1.5;
    w.style.visibility = shown ? "" : "hidden";
  });
}
function pairRect(side) {
  const { W, H, u, X, mode } = L;
  if (mode === "wide") return { x: (side ? 1226 : 216) * X, y: .4835 * H, w: 318 * u, h: 480 * u };
  if (mode === "tablet") return { x: (side ? .848 : .152) * W, y: (side ? .6 : .36) * H, w: 198 * L.k, h: 299 * L.k };
  const top = L.wordY - L.gap - L.wordSize / 2, bottom = L.wordY + L.gap + L.wordSize / 2;
  const h = Math.min(.72 * W, top - 4 - (L.navY + 20), L.filterY - 22 - bottom - 4);
  return { x: (side ? .7 : .3) * W, y: side ? bottom + 4 + h / 2 : top - 4 - h / 2, w: h * .6625, h };
}
function makePair(c) {
  return C[c].pair.map((i, side) => {
    const o = new Oval($(".pairs", V.cat), i, { open: openItem, side: L.mode === "phone" ? (side ? -1 : 1) : 0 });
    const r = pairRect(side);
    o.rect = r; o.off = 0;
    return o.size(r.w, r.h).at(r.x, r.y);
  });
}
const offsetOval = (o, off) => { o.off = off; o.at(o.rect.x, o.rect.y + off, o.rect.w, o.rect.h); };
function restCat() {
  cancel("words");
  placeWords(state.cat);
  words.forEach(w => { w.style.opacity = ""; w.style.clipPath = ""; w.style.scale = ""; });
  leaving.forEach(o => o.remove()); leaving = [];
  pair.forEach(o => o.remove()); pair = makePair(state.cat);
  setLine($(".line", V.cat), L.wordY, halfGap(state.cat));
}
/** Moves the list to category n and swaps the pair of photos. */
function moveTo(n) {
  const dir = Math.sign(n - state.cat); if (!dir) return Promise.resolve();
  const from = wordPos, fromGap = halfGap(state.cat), toGap = halfGap(n), H = L.H;
  state.cat = n;
  const jobs = [
    tween("words", .66, 0, E.lin, x => {
      const k = E.word(x), s = 1 + .2 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(x, .93))), 1.4);
      placeWords(lerp(from, n, k), s);
      setLine($(".line", V.cat), L.wordY, lerp(fromGap, toGap, k));
    }),
  ];
  const old = pair; leaving.push(...old);
  old.forEach((o, side) => {
    o.el.tabIndex = -1; o.el.style.pointerEvents = "none"; if (turned.has(o)) o.hover(false);
    const start = o.off, end = (side ? 1 : -1) * dir * 1.22 * H;
    jobs.push(tween(o.id + "move", 1.27, .17, E.pair, t => offsetOval(o, lerp(start, end, t))).then(() => { o.remove(); leaving = leaving.filter(x => x !== o); }));
  });
  pair = makePair(n);
  pair.forEach((o, side) => {
    const start = (side ? -1 : 1) * dir * 1.22 * H;
    jobs.push(tween(o.id + "move", 1.27, .17, E.pair, t => offsetOval(o, lerp(start, 0, t))));
  });
  return Promise.all(jobs);
}

/* Stepping: wheel, keys and swipes. Steps are at least 1.1 s apart, with one waiting. */
let lastStep = -1e9, queued = 0, queueTimer = 0;
function step(dir) {
  if (state.view !== "cat" || busy) return;
  const gap = still() ? 0 : 1100, left = lastStep + gap - performance.now();
  if (left > 0) {
    queued = dir; clearTimeout(queueTimer);
    queueTimer = setTimeout(() => { const d = queued; queued = 0; d && step(d); }, left + 5);
    return;
  }
  const n = clamp(state.cat + dir, 0, C.length - 1);
  if (n === state.cat) return;
  lastStep = performance.now();
  moveTo(n);
}
const wheel = { t: 0, dir: 0, avg: 0, prev: 0, armed: false };
function catWheel(e) {
  const now = performance.now(), v = Math.abs(e.deltaY) * (e.deltaMode === 1 ? 16 : 1), dir = Math.sign(e.deltaY);
  if (!v) return;
  if (now - wheel.t > 180 || dir !== wheel.dir) { step(dir); wheel.avg = v; wheel.armed = false; }
  else {
    if (wheel.armed && v > 1.35 * wheel.avg) { step(dir); wheel.armed = false; }
    else {
      const slowing = v < wheel.prev * .95 || v < wheel.avg * .85;
      if (slowing) wheel.armed = true;
      else if (v >= 8 && now - lastStep >= 1100) step(dir);
    }
    wheel.avg = wheel.avg * .7 + v * .3;
  }
  wheel.t = now; wheel.dir = dir; wheel.prev = v;
}

/* ---------- view 2: products ---------- */
const gridEl = $(".grid", V.prod), content = $(".content", V.prod);
let cards = [];   // one oval per visible slot

const SLOTS = [[258,342,218,305],[1248,595,258,361],[591,510,266,372],[936,402,242,330],[156,664,197,277],[905,995,236,330],[560,1078,250,345],[1215,1130,240,332],[240,1130,262,362],[880,1420,262,362],[540,1590,230,318],[1230,1610,250,345]];
const GRIDPOS = [[0,0],[0,3],[0,1],[0,2],[1,0],[1,2],[1,1],[1,3],[2,0],[2,2],[2,1],[2,3]];   // [row, column] of each slot

function list() {
  const c = C[state.cat], first = [...c.pair, 4, 5, 3];
  const order = [...new Set([...first, ...P.map(p => p.i)])];
  return order.filter(i => state.tag ? P[i].tags.includes(state.tag) : state.filter === "all" || P[i].family === state.filter);
}
/** Slot rectangles in content coordinates. */
function slots(n) {
  const { W, u, X, mode, headY } = L;
  if (mode === "wide") {
    const at = ([x, y, w, h]) => ({ x: x * X, y: y * u - headY, w: w * u, h: h * u });
    if (n === 1) return [at([720, 530, 282, 390])];
    if (n === 2) return [at(SLOTS[2]), at(SLOTS[3])];
    return SLOTS.slice(0, n).map(at);
  }
  const cols = mode === "tablet" ? [.175, .5, .825] : [.27, .73];
  const w = W * (mode === "tablet" ? .235 : .355), h = w * 1.42, lift = h * (mode === "tablet" ? .42 : .45);
  const top = (mode === "tablet" ? 88 : 80) + h / 2, pitch = h + (mode === "tablet" ? 76 : 66);
  return Array.from({ length: n }, (_, k) => {
    const c = k % cols.length, r = Math.floor(k / cols.length);
    return { x: cols[c] * W, y: top + r * pitch + (c === 1 ? lift : 0), w, h };
  });
}
const contentHeight = rs => Math.max(L.H - L.headY, ...rs.map(r => r.y + r.h / 2 + 100));
function card(i, r) {
  const o = new Oval(content, i, { open: openItem });
  o.rect = r;
  return o.size(r.w, r.h).at(r.x, r.y);
}
function headings() {
  const c = C[state.cat], title = $(".title", V.prod), subs = $(".subs", V.prod);
  title.textContent = c.word;
  subs.innerHTML = "";
  c.subs.forEach(tag => {
    const b = el("button", "", subs); b.type = "button"; b.textContent = tag;
    b.setAttribute("aria-pressed", state.tag === tag);
    b.addEventListener("click", () => {
      if (busy) return;
      const next = state.tag === tag ? null : tag;
      refilter("all", next, 1);
    });
  });
}
function layoutHead() {
  const { u, mode, headY } = L;
  const mask = $(".titlemask", V.prod), subs = $(".subs", V.prod), head = $(".headbg", V.prod);
  const fs = mode === "wide" ? Math.max(12, 22 * u) : L.fs, sfs = mode === "wide" ? Math.max(11, 20 * u) : mode === "tablet" ? 15 : 11.5;
  const titleY = mode === "wide" ? 62 * u : (L.navY + headY) / 2 + 8;
  Object.assign(mask.style, { top: titleY - fs * .7 + "px", height: fs * 1.4 + "px", fontSize: fs + "px", lineHeight: "1.4" });
  Object.assign(subs.style, { top: headY + 13 * u + "px", fontSize: sfs + "px", gap: (mode === "wide" ? 46 * u : mode === "tablet" ? 34 : 16) + "px" });
  Object.assign(head.style, { top: headY + 1 + "px", height: 13 * u + 32 + "px" });
  gridEl.style.top = headY + 1 + "px";
}
function restProd(keepScroll) {
  const y = keepScroll ? gridEl.scrollTop : 0;
  headings(); layoutHead();
  cards.forEach(o => o.remove());
  const ids = list(), rs = slots(ids.length);
  content.style.height = contentHeight(rs) + "px";
  cards = ids.map((i, k) => card(i, rs[k]));
  gridEl.scrollTop = scroll.at = scroll.to = y;
  setLine($(".line", V.prod), L.headY);
  $(".line", V.prod).style.opacity = 1;
  $(".title", V.prod).style.transform = ""; $(".subs", V.prod).style.opacity = 1;
  $(".content", V.prod).style.opacity = "";
}

/* Filtering: ovals travel sideways and never fade. */
const FILTERS = ["floral", "all", "woody"];
async function refilter(filter, tag, dir) {
  if (busy) return;
  const before = list().join();
  state.filter = filter; state.tag = tag;
  movePill(true);
  $$(".subs button", V.prod).forEach(b => b.setAttribute("aria-pressed", b.textContent === tag));
  const ids = list();
  if (ids.join() === before) return;
  busy = true;
  cards.forEach(o => turned.has(o) && o.calm());
  const { W, mode } = L, rs = slots(ids.length), old = cards, next = [], jobs = [];
  const height = contentHeight(rs);
  content.style.height = Math.max(height, parseFloat(content.style.height)) + "px";
  const scrollFrom = gridEl.scrollTop;
  if (scrollFrom) tween("scrollTop", 1.1, 0, E.slide, t => { gridEl.scrollTop = scroll.at = scroll.to = lerp(scrollFrom, 0, t); });

  const delayFor = x => .2 * clamp(dir > 0 ? 1 - x / W : x / W, 0, 1);
  const move = (o, to, swap) => {
    const from = { x: o.cx, y: o.cy, w: o.cw, h: o.ch }, delay = delayFor(from.x);
    // Take the new size as the base, then travel with transforms only.
    o.size(to.w, to.h).at(from.x, from.y, from.w, from.h);
    o.rect = to;
    jobs.push(tween(o.id + "move", 1.12, delay, E.slide, t => o.at(lerp(from.x, to.x, t), lerp(from.y, to.y, t), lerp(from.w, to.w, t), lerp(from.h, to.h, t))));
    if (swap !== undefined && swap !== o.p.i) {
      jobs.push(tween(o.id + "coin", .267, .3, E.expIn, t => o.coin(lerp(1, .012, t))).then(() => {
        o.set(swap);
        return tween(o.id + "coin", .42, .033, E.expOut, t => o.coin(lerp(.2, 1, t)));
      }));
    }
  };
  const leave = o => {
    const from = o.cx, to = from + dir * W * (mode === "wide" ? .62 : 1.1);
    jobs.push(tween(o.id + "move", 1.12, delayFor(from), E.slide, t => o.at(lerp(from, to, t), o.cy)).then(() => o.remove()));
  };
  const enter = (i, r, fromX) => {
    const o = card(i, r).at(fromX, r.y);
    jobs.push(tween(o.id + "move", 1.12, delayFor(fromX + dir * W * .6), E.slide, t => o.at(lerp(fromX, r.x, t), r.y)));
    return o;
  };

  if (mode === "wide" && old.length > 2 && ids.length > 2) {
    const slotAt = (r, c) => GRIDPOS.findIndex(([a, b]) => a === r && b === c);
    const used = new Set();
    ids.forEach((id, k) => {
      const [r, c] = GRIDPOS[k], src = slotAt(r, c - 2 * dir);
      if (src >= 0 && old[src]) { used.add(src); move(old[src], rs[k], id); next[k] = old[src]; }
      else next[k] = enter(id, rs[k], rs[k].x - dir * W * .62);
    });
    old.forEach((o, k) => used.has(k) || leave(o));
  } else {
    old.forEach(leave);
    ids.forEach((id, k) => next[k] = enter(id, rs[k], rs[k].x - dir * W * 1.1));
  }
  cards = next;
  await Promise.all(jobs);
  content.style.height = height + "px";
  // Keep tab order the same as slot order.
  cards.forEach(o => content.appendChild(o.el));
  busy = false;
}

/* ---------- filter pill ---------- */
const filterEl = $("#filter"), pill = $("#pill");
let pillAt = null;
function movePill(animate) {
  const b = $(`[data-f="${state.filter}"]`, filterEl);
  const to = { x: b.offsetLeft, w: b.offsetWidth }, from = pillAt || to;
  $$("button", filterEl).forEach(x => x.setAttribute("aria-pressed", x === b));
  const put = (x, w) => { pillAt = { x, w }; pill.style.transform = `translateX(${x}px)`; pill.style.width = w + "px"; };
  if (animate) tween("pill", .6, 0, E.slide, t => put(lerp(from.x, to.x, t), lerp(from.w, to.w, t)));
  else put(to.x, to.w);
}
$$("button", filterEl).forEach(b => b.addEventListener("click", async () => {
  if (busy) return;
  const f = b.dataset.f;
  if (state.view === "prod") {
    const dir = FILTERS.indexOf(f) < FILTERS.indexOf(state.filter) ? 1 : -1;
    refilter(f, null, f === state.filter ? 1 : dir);
  } else if (state.view === "cat" && f !== "all") {
    openCategory(C.findIndex(c => c.word.toLowerCase() === f), f);
  }
}));
function filterShow(on, dur, delay) {
  const from = +filterEl.style.opacity || 0;
  if (on) filterEl.style.visibility = "visible";
  return tween("filter", dur, delay, E.lin, t => filterEl.style.opacity = lerp(from, on ? 1 : 0, t))
    .then(() => { if (!on && filterEl.style.opacity === "0") filterEl.style.visibility = "hidden"; });
}

/* ---------- view 3: product ---------- */
const itemEl = V.item, col = $(".col", itemEl), scroller = $(".scroller", itemEl), bigWrap = $(".big", itemEl);
let big = null;
const priceOf = () => Math.round(P[state.item].price * state.size / 10) * 10;

const thumbs = [4, 0, 2, 3, 5].map(i => {
  const b = el("button", "", $(".thumbs", itemEl)), p = P[i];
  b.type = "button"; b.dataset.i = i; b.setAttribute("aria-label", p.name);
  const ph = el("b", "", el("i", "", b)), cell = i % 4;
  Object.assign(ph.style, { backgroundImage: `url(assets/b${Math.floor(i / 4) + 1}.webp)`, backgroundSize: "200% 200%", backgroundPosition: `${(cell % 2) * 100}% ${Math.floor(cell / 2) * 100}%`, transform: "translateY(-3%) scale(1.18)" });
  b.addEventListener("click", () => switchItem(i));
  return b;
});
function itemText() {
  const p = P[state.item];
  $(".price", itemEl).textContent = money(priceOf());
  $(".notes", itemEl).innerHTML = p.notes.map(n => `<span>${n}</span>`).join("");
  $(".copy", itemEl).innerHTML = p.copy.join("<br>");
  $(".path", itemEl).textContent = `${C[state.cat].word} * ${p.tags[0]} * Orvel`;
  thumbs.forEach(b => b.setAttribute("aria-pressed", +b.dataset.i === state.item));
  $$(".sizes button", itemEl).forEach(b => b.setAttribute("aria-pressed", +b.dataset.k === state.size));
}
function bigRect() {
  const { W, H, u, X, mode } = L;
  if (mode === "wide") return { x: 937 * X, y: 680 * u, w: 737 * u, h: 1112 * u };
  const w = W * (mode === "tablet" ? .58 : .7), h = w * 1.46;
  return { x: W / 2, y: L.navY + w * .24 + h / 2, w, h };
}
function restItem() {
  const { W, H, u, X, mode } = L, wide = mode === "wide";
  itemEl.classList.toggle("narrow", !wide);
  itemText();
  big?.remove();
  big = new Oval(bigWrap, state.item, { hover: false, price: false, big: true });
  const r = big.rect = bigRect();
  big.size(r.w, r.h).at(r.x, r.y).setName(1);
  big.el.setAttribute("role", "img"); big.el.setAttribute("aria-label", P[state.item].name);
  const fs = wide ? Math.max(12, 19 * u) : mode === "tablet" ? 17 : 14;
  const s = col.style;
  s.fontSize = fs + "px";
  if (wide) Object.assign(s, { left: L.side + "px", top: "0", bottom: "0", width: Math.max(265, 400 * u) + "px", padding: `${130 * u}px 4px 90px 0` });
  else Object.assign(s, { left: "0", top: r.y + r.h / 2 + 28 + "px", bottom: "auto", width: "100%", padding: `0 ${L.side}px 60px` });
  Object.assign($(".price", itemEl).style, { fontSize: (wide ? Math.max(30, 64 * u) : 40) + "px" });
  Object.assign($(".add", itemEl).style, { height: (wide ? Math.max(36, 48 * u) : 48) + "px", padding: `0 ${wide ? Math.max(14, 24 * u) : 24}px`, fontSize: (wide ? Math.max(11, 16 * u) : 14) + "px" });
  $(".notes", itemEl).style.gap = (wide ? 28 * u : 24) + "px";
  const tw = wide ? Math.max(36, 75 * u) : 56;
  $(".thumbs", itemEl).style.gap = (wide ? Math.max(8, 14 * u) : 12) + "px";
  thumbs.forEach(b => Object.assign(b.style, { width: tw + "px", height: tw * 107 / 75 + "px" }));
  const pfs = Math.max(11, 15 * u);
  Object.assign($(".path", itemEl).style, { left: L.side + "px", top: 92 * u - 12 + "px", fontSize: pfs + "px" });
  Object.assign($(".pathbg", itemEl).style, { width: L.side + Math.max(265, 400 * u) + "px", height: 92 * u + Math.max(14, pfs) + "px" });
  $$(".fade", itemEl).forEach(e => e.style.opacity = "");
  col.style.opacity = ""; $(".path", itemEl).style.opacity = ""; $(".path", itemEl).style.translate = "";
  $(".clip", itemEl).style.transform = ""; $(".inner", itemEl).style.transform = "";
  col.scrollTop = 0; scroller.scrollTop = 0;
}
let switching = false;
async function switchItem(i) {
  if (busy || switching || i === state.item) return;
  switching = true;
  await big.nameTo(0, .3, 0, E.name);
  state.item = i;
  thumbs.forEach(b => b.setAttribute("aria-pressed", +b.dataset.i === i));
  history.replaceState(snapshot(), "", "#product");
  const fades = [col.querySelector(".price"), ...$$(".fade", itemEl)];
  tween("fadeText", .22, 0, E.lin, t => fades.forEach(e => e.style.opacity = 1 - t));
  if (!still()) await tween(big.id + "coin", .25, 0, E.expIn, t => big.coin(lerp(1, .012, t)));
  big.set(i); big.setName(0); big.el.setAttribute("aria-label", P[i].name);
  itemText();
  tween("fadeText", .3, 0, E.lin, t => fades.forEach(e => e.style.opacity = t));
  await Promise.all([
    tween(big.id + "coin", .42, 0, E.expOut, t => big.coin(lerp(.2, 1, t))),
    big.nameTo(1, .85, 0, E.arc),
  ]);
  switching = false;
}
$$(".sizes button", itemEl).forEach(b => b.addEventListener("click", () => { state.size = +b.dataset.k; itemText(); }));
let addTimer = 0, cartTimer = 0;
const cartBtn = $("#cart");
const cartLabel = () => cartBtn.textContent = state.cart ? `Cart ${state.cart}` : "Cart";
$(".add", itemEl).addEventListener("click", e => {
  state.cart++; state.last = state.item; cartLabel();
  e.target.textContent = "Added"; clearTimeout(addTimer);
  addTimer = setTimeout(() => e.target.textContent = "Add to cart", 1200);
});
cartBtn.addEventListener("click", () => {
  if (busy) return;
  if (state.last === null) { cartBtn.textContent = "Empty"; clearTimeout(cartTimer); cartTimer = setTimeout(cartLabel, 1200); return; }
  if (state.view === "item") switchItem(state.last); else openItem(state.last);
});

/* ---------- moving between views ---------- */
const snapshot = () => ({ view: state.view, cat: state.cat, item: state.item });
const push = () => history.pushState(snapshot(), "", "#" + { cat: "categories", prod: "products", item: "product" }[state.view]);
function only(name) {
  Object.entries(V).forEach(([k, v]) => { const on = k === name; v.classList.toggle("on", on); v.inert = !on; v.style.zIndex = ""; v.style.transform = ""; v.style.background = ""; v.style.removeProperty("--photo"); });
  state.view = name;
}
const focusLater = node => { if (document.activeElement && document.activeElement !== document.body) node?.focus({ preventScroll: true }); };

async function openCategory(i, filter = "all") {
  if (busy || state.view !== "cat") return;
  busy = true; queued = 0; clearTimeout(queueTimer);
  if (i !== state.cat) await moveTo(i);
  pair.forEach(o => o.calm()); leaving.forEach(o => o.remove()); leaving = [];
  state.filter = filter; state.tag = null;
  movePill(true);
  restProd(false);
  const H = L.H, word = words[i], line = $(".line", V.cat), gap = halfGap(i);
  const prod = V.prod;
  prod.classList.add("on"); prod.style.zIndex = 2;
  $(".line", prod).style.opacity = 0; $(".headbg", prod).style.visibility = "hidden";
  const title = $(".title", prod), subs = $(".subs", prod);
  const jobs = [
    tween("w1", .14, 0, E.soft, t => word.style.scale = `${lerp(1, .96, t)} 1`)
      .then(() => tween("w1", .26, 0, E.soft, t => word.style.scale = `${lerp(.96, 1.045, t)} 1`)),
    tween("w2", .55, .14, E.lin, t => words.forEach(w => w !== word && (w.style.opacity = 1 - t))),
    tween("w3", .5, .53, E.close, t => word.style.clipPath = `inset(-10% ${50 * t}% -10% ${50 * t}%)`),
  ];
  let lineY = L.wordY, lineGap = gap;
  jobs.push(tween("l1", .52, .24, E.up, t => { lineY = lerp(L.wordY, L.headY, t); setLine(line, lineY, lineGap); }));
  jobs.push(tween("l2", .5, .53, E.close, t => { lineGap = gap * (1 - t); setLine(line, lineY, lineGap); }));
  // The pair becomes the first two cards; everything else rises from below.
  const ids = list();
  cards.forEach((o, k) => {
    const to = o.rect, from = pair.find(p => p.p.i === ids[k]);
    if (from) {
      const a = { x: from.cx, y: from.cy - L.headY - 1, w: from.cw, h: from.ch };
      from.el.style.visibility = "hidden";
      o.at(a.x, a.y, a.w, a.h);
      jobs.push(tween(o.id + "move", .95, .24, E.slide, t => o.at(lerp(a.x, to.x, t), lerp(a.y, to.y, t), lerp(a.w, to.w, t), lerp(a.h, to.h, t))));
    } else {
      jobs.push(tween(o.id + "move", 1, .28 + .2 * to.x / L.W, E.rise, t => o.at(to.x, to.y + .94 * H * (1 - t))));
    }
  });
  pair.forEach(o => { if (!ids.includes(o.p.i)) o.el.style.visibility = "hidden"; });
  jobs.push(tween("title", .4, .62, E.soft, t => title.style.transform = `translateY(${105 * (1 - t)}%)`));
  jobs.push(tween("subs", .3, .6, E.lin, t => subs.style.opacity = t));
  await Promise.all(jobs);
  $(".line", prod).style.opacity = 1; $(".headbg", prod).style.visibility = "";
  only("prod"); push(); busy = false;
  focusLater(cards[0]?.el);
}

async function openItem(i) {
  if (busy) return;
  const src = state.view; if (src === "item") return;
  busy = true; state.item = i; state.size = 1;
  [...turned].forEach(o => o.calm());
  const source = V[src], H = L.H;
  const y0 = src === "prod" ? L.headY : L.wordY, gap0 = src === "prod" ? 0 : halfGap(state.cat);
  restItem();
  itemEl.classList.add("on"); itemEl.style.zIndex = 4;
  const clip = $(".clip", itemEl), inner = $(".inner", itemEl), drop = $("#drop"), path = $(".path", itemEl), r = big.rect;
  inner.style.background = "var(--page)";
  $(".line", source).style.visibility = "hidden";
  drop.style.visibility = "visible";
  big.setName(0); col.style.opacity = 0; path.style.opacity = 0;
  const jobs = [
    tween("drop", .94, 0, E.drop, t => {
      const y = lerp(y0, H + 2, t);
      setLine(drop, y, gap0 * (1 - t));
      const ty = Math.min(0, y - H);
      clip.style.transform = `translateY(${ty}px)`; inner.style.transform = `translateY(${-ty}px)`;
    }),
    tween(big.id + "move", 1.02, 0, E.drop, t => big.at(r.x, r.y + .6 * H * (1 - t))),
    big.nameTo(1, .95, .3, E.arc),
    tween("col", .38, .42, E.lin, t => col.style.opacity = t),
    tween("path", .34, .48, E.soft, t => { path.style.opacity = t; path.style.translate = `0 ${14 * (1 - t)}px`; }),
    filterShow(false, .35, .2),
  ];
  if (src === "prod") {
    const title = $(".title", source), subs = $(".subs", source);
    jobs.push(tween("title", .34, 0, E.soft, t => title.style.transform = `translateY(${-105 * t}%)`));
    jobs.push(tween("subs", .2, 0, E.lin, t => subs.style.opacity = 1 - t));
  } else jobs.push(tween("w2", .34, 0, E.lin, t => words.forEach(w => w.style.opacity = 1 - t)));
  await Promise.all(jobs);
  drop.style.visibility = "hidden"; $(".line", source).style.visibility = "";
  inner.style.background = "";
  if (src === "cat") words.forEach(w => w.style.opacity = "");
  else { $(".title", source).style.transform = ""; $(".subs", source).style.opacity = 1; }
  only("item"); push(); busy = false;
  focusLater($(".add", itemEl));
}

/** The "panel" move: the next view slides up over the current one. */
async function panel(name, record = true) {
  busy = true; queued = 0; clearTimeout(queueTimer);
  [...turned].forEach(o => o.calm());
  const v = V[name], H = L.H, line = $(".line", v), inner = $(".inner", v);
  if (name === "cat") restCat(); else restProd(true);
  v.classList.add("on"); v.style.zIndex = 5;
  const jobs = [
    tween("panel", .68, 0, E.panel, t => v.style.transform = `translateY(${H * (1 - t)}px)`),
    tween("panelColor", .52, 0, E.lin, t => {
      v.style.background = `rgb(${Math.round(lerp(165, 247, t))},${Math.round(lerp(141, 242, t))},${Math.round(lerp(128, 239, t))})`;
      v.style.setProperty("--photo", lerp(.35, 1, t));
    }),
  ];
  if (name === "cat") {
    const holder = $(".words", v), gap = halfGap(state.cat);
    jobs.push(tween("rise", .95, 0, E.soft, t => holder.style.transform = `translateY(${.41 * H * (1 - t)}px)`));
    pair.forEach((o, side) => jobs.push(tween(o.id + "move", 1.1, 0, E.soft, t => offsetOval(o, (side ? -1 : 1) * .56 * H * (1 - t)))));
    jobs.push(tween("grow", .5, .42, E.soft, t => setLine(line, L.wordY, gap, t)));
    filterEl.style.opacity = 0; state.filter = "all"; state.tag = null; movePill(false);
  } else {
    jobs.push(tween("rise", 1.1, 0, E.soft, t => inner.style.transform = `translateY(${.41 * H * (1 - t)}px)`));
    jobs.push(tween("grow", .3, .45, E.lin, t => line.style.opacity = t));
    filterEl.style.opacity = 0; movePill(false);
  }
  jobs.push(filterShow(true, .36, .63));
  await Promise.all(jobs);
  inner.style.transform = "";
  only(name); if (record) push(); busy = false;
}
const goHome = () => { if (!busy && state.view !== "cat") panel("cat"); };
const goBack = () => { if (!busy) state.view === "item" ? panel("prod") : goHome(); };
$("#brand").addEventListener("click", goHome);
$("#menu").addEventListener("click", goHome);
$(".path", itemEl).addEventListener("click", goBack);

/* Browser back and forward use the same moves. */
const DEPTH = { cat: 0, prod: 1, item: 2 };
addEventListener("popstate", async function onPop(e) {
  const s = e.state || { view: "cat", cat: state.cat, item: state.item };
  if (busy || switching) return void setTimeout(() => onPop({ state: history.state }), 150);
  if (s.view === state.view) { if (s.view === "item" && s.item !== state.item) switchItem(s.item); return; }
  const forward = DEPTH[s.view] > DEPTH[state.view];
  state.cat = s.cat; state.item = s.item;
  // Forward moves push a new entry; replace it with the one the browser is already on.
  const keep = history.pushState;
  history.pushState = (a, b, c) => history.replaceState(a, b, c);
  if (!forward) await panel(s.view, false);
  else if (s.view === "item") await openItem(s.item);
  else await panel("prod", false);
  history.pushState = keep;
});

/* ---------- input ---------- */
const scroll = { at: 0, to: 0 };
const maxScroll = () => gridEl.scrollHeight - gridEl.clientHeight;
gridEl.addEventListener("scroll", () => { if (Math.abs(gridEl.scrollTop - scroll.at) > 2) scroll.at = scroll.to = gridEl.scrollTop; });
const ring = $("#ring");
let wheelUntil = 0;
addEventListener("wheel", e => {
  if (e.ctrlKey) return;
  wheelUntil = performance.now() + 190;
  const delta = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
  if (state.view === "cat") { e.preventDefault(); catWheel(e); }
  else if (state.view === "prod") {
    e.preventDefault();
    if (busy) return;
    scroll.to = clamp(scroll.to + delta, 0, maxScroll());
    if (still()) gridEl.scrollTop = scroll.at = scroll.to;
  } else if (L.mode === "wide" && !col.contains(e.target)) col.scrollTop += delta;
}, { passive: false });

addEventListener("keydown", e => {
  if (e.key === "Escape") return goBack();
  const arrow = { ArrowDown: 1, ArrowUp: -1, PageDown: 1, PageUp: -1 }[e.key];
  if (!arrow || busy) return;
  const page = e.key.startsWith("Page");
  if (state.view === "cat") { e.preventDefault(); step(arrow); }
  else if (state.view === "prod") { e.preventDefault(); scroll.to = clamp(scroll.to + arrow * (page ? .8 * L.H : 120), 0, maxScroll()); if (still()) gridEl.scrollTop = scroll.at = scroll.to; }
  else { e.preventDefault(); (L.mode === "wide" ? col : scroller).scrollBy({ top: arrow * (page ? .8 * L.H : 120), behavior: still() ? "auto" : "smooth" }); }
});
let touchY = null;
V.cat.addEventListener("touchstart", e => touchY = e.touches[0].clientY, { passive: true });
V.cat.addEventListener("touchend", e => {
  if (touchY === null) return;
  const d = touchY - e.changedTouches[0].clientY; touchY = null;
  if (Math.abs(d) > 36) step(Math.sign(d));
});
addEventListener("pointerdown", e => { if (e.pointerType === "touch" && !e.target.closest(".oval")) [...turned].forEach(o => o.hover(false)); });

/* ---------- ring cursor and the frame loop ---------- */
const fine = matchMedia("(hover: hover) and (pointer: fine)");
const mouse = { x: -100, y: -100, rx: -100, ry: -100, w: 44, h: 44, down: false, seen: false };
addEventListener("pointermove", e => {
  if (e.pointerType !== "mouse" || !fine.matches) { ring.style.visibility = "hidden"; document.documentElement.classList.remove("ring"); return; }
  mouse.x = e.clientX; mouse.y = e.clientY;
  if (!mouse.seen) { mouse.rx = mouse.x; mouse.ry = mouse.y; mouse.seen = true; }
  ring.style.visibility = "visible"; document.documentElement.classList.add("ring");
});
document.documentElement.addEventListener("pointerleave", () => { ring.style.visibility = "hidden"; mouse.seen = false; });
addEventListener("pointerdown", () => { mouse.down = true; ring.classList.add("press"); });
addEventListener("pointerup", () => { mouse.down = false; ring.classList.remove("press"); });

let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
  for (const [key, t] of tweens) {
    if (now < t.start) continue;
    const x = t.dur ? Math.min(1, (now - t.start) / t.dur) : 1;
    t.update(t.ease(x));
    if (x === 1 && tweens.get(key) === t) { tweens.delete(key); t.resolve(); }
  }
  if (state.view === "prod" && Math.abs(scroll.to - scroll.at) > .3) {
    scroll.at = lerp(scroll.at, scroll.to, 1 - Math.exp(-dt / .15));
    gridEl.scrollTop = scroll.at;
  }
  const base = Math.max(30, 44 * L.u), wheeling = now < wheelUntil, k = mouse.down ? .86 : 1;
  const ks = still() ? 1 : 1 - Math.exp(-dt / .07), kp = still() ? 1 : 1 - Math.exp(-dt / .045);
  mouse.w = lerp(mouse.w, base * k * (wheeling ? .92 : 1), ks);
  mouse.h = lerp(mouse.h, base * k * (wheeling ? 1.55 : 1), ks);
  mouse.rx = lerp(mouse.rx, mouse.x, kp); mouse.ry = lerp(mouse.ry, mouse.y, kp);
  Object.assign(ring.style, { width: mouse.w + "px", height: mouse.h + "px", transform: `translate(${mouse.rx - mouse.w / 2}px, ${mouse.ry - mouse.h / 2}px)` });
  requestAnimationFrame(frame);
}

/* ---------- layout, resize and entrance ---------- */
function layout() {
  measure();
  const { u, mode, fs, navY, W } = L, root = document.documentElement.style;
  root.setProperty("--fs", fs + "px"); root.setProperty("--u", u + "px");
  const edge = mode === "wide" ? { l: 52 * L.X, r: 30 * L.X } : { l: L.side, r: L.side };
  Object.assign($("#brand").style, { left: edge.l + "px", top: navY + "px", fontSize: fs + "px" });
  Object.assign($("#navRight").style, { right: edge.r + "px", top: navY + "px", transform: "translateY(-50%)", gap: (mode === "wide" ? 64 * u : mode === "tablet" ? 40 : 24) + "px" });
  filterEl.style.top = L.filterY + "px";
  filterEl.style.gap = (mode === "wide" ? 32 * u : mode === "tablet" ? 24 : 8) + "px";
  $$("button", filterEl).forEach(b => Object.assign(b.style, { height: Math.max(30, 45 * u) + "px", padding: `0 ${mode === "phone" ? 22 : Math.max(20, 36 * u)}px` }));
  words.forEach(w => w.style.fontSize = L.wordSize + "px");
  movePill(false);
}
function relayout() {
  if (busy || switching) return void (resizeTimer = setTimeout(relayout, 60));
  layout();
  [...turned].forEach(o => o.calm());
  if (state.view === "cat") restCat();
  else if (state.view === "prod") restProd(true);
  else restItem();
}
let resizeTimer = 0;
addEventListener("resize", () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(relayout, 60); });

(async function start() {
  history.replaceState({ view: "cat", cat: state.cat, item: state.item }, "", "#categories");
  measure();
  requestAnimationFrame(frame);
  const images = ["b1", "b2", "b3", "i1", "i2", "i3", "hero"].map(n => { const im = new Image(); im.src = `assets/${n}.webp`; return im.decode().catch(() => {}); });
  const fonts = Promise.all([document.fonts.load('500 40px "Cinzel"'), document.fonts.load('500 16px "Hanken Grotesk"')]);
  await Promise.race([Promise.all([...images, fonts]), new Promise(r => setTimeout(r, 5000))]);
  // Paint every photo once, almost invisibly, so the first click has nothing to load.
  const warm = el("div", "", document.body);
  warm.style.cssText = "position:fixed;inset:0;opacity:.01;pointer-events:none";
  ["b1", "b2", "b3", "i1", "i2", "i3", "hero"].forEach(n => el("div", "", warm).style.cssText = `position:absolute;width:200px;height:300px;background:url(assets/${n}.webp) 0/cover`);
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  warm.remove();
  layout();
  Object.values(V).forEach(v => v.inert = true);
  await panel("cat", false);
})();
