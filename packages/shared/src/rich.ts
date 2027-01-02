// Formatted text: bold, italic, one kind of heading, lists, links and pictures. Nothing else exists here, so nothing else
// can be saved or shown: it is kept as a small tree of known parts, never as HTML.
export type Mark = { type: "bold" } | { type: "italic" } | { type: "link"; attrs: { href: string } };
export type RichNode = {
  type: "paragraph" | "heading" | "bulletList" | "orderedList" | "listItem" | "image" | "text" | "hardBreak";
  text?: string;
  marks?: Mark[];
  attrs?: { level: 3 } | { src: string; alt: string };
  content?: RichNode[];
};
export type RichDoc = { type: "doc"; content: RichNode[] };

const DEEPEST_LIST = 3;
const MAX_PICTURES = 8;

/** The full address when it is an ordinary link, or nothing. */
export function safeLink(v: unknown): string {
  if (typeof v !== "string" || v.length > 500 || !URL.canParse(v.trim())) return "";
  const url = new URL(v.trim());
  return ["https:", "http:", "mailto:"].includes(url.protocol) ? url.href : "";
}
/** The address when it can be one of a picture, or nothing. */
export const safePicture = (v: unknown) => (typeof v === "string" && v.length <= 500 && /^https:\/\/[^\s"'<>]+$/.test(v) && URL.canParse(v) ? v : "");

type Loose = { type?: unknown; text?: unknown; marks?: unknown; attrs?: Record<string, unknown> | null; content?: unknown };
const list = (v: unknown): Loose[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);

function inline(nodes: unknown): RichNode[] {
  return list(nodes).flatMap((n): RichNode[] => {
    if (n.type === "hardBreak") return [{ type: "hardBreak" }];
    const text = n.type === "text" && typeof n.text === "string" ? n.text.replace(/[\u0000-\u001f\u007f]/g, " ") : "";
    if (!text) return [];
    const given = list(n.marks);
    const href = safeLink(given.find((m) => m.type === "link")?.attrs?.href);
    const marks: Mark[] = [];
    if (given.some((m) => m.type === "bold")) marks.push({ type: "bold" });
    if (given.some((m) => m.type === "italic")) marks.push({ type: "italic" });
    if (href) marks.push({ type: "link", attrs: { href } });
    return [marks.length ? { type: "text", text, marks } : { type: "text", text }];
  });
}

const withContent = (node: RichNode, content: RichNode[]): RichNode => (content.length ? { ...node, content } : node);

function blocks(nodes: unknown, depth = 0): RichNode[] {
  return list(nodes).flatMap((n): RichNode[] => {
    if (n.type === "paragraph") return [withContent({ type: "paragraph" }, inline(n.content))];
    if (n.type === "heading" && !depth) return [withContent({ type: "heading", attrs: { level: 3 } }, inline(n.content))];
    if (n.type === "image" && !depth) {
      const src = safePicture(n.attrs?.src);
      const alt = typeof n.attrs?.alt === "string" ? n.attrs.alt.replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, 200) : "";
      return src ? [{ type: "image", attrs: { src, alt } }] : [];
    }
    if ((n.type === "bulletList" || n.type === "orderedList") && depth < DEEPEST_LIST) {
      const items = list(n.content).filter((i) => i.type === "listItem").map((i): RichNode => {
        const inside = blocks(i.content, depth + 1);
        return { type: "listItem", content: inside[0]?.type === "paragraph" ? inside : [{ type: "paragraph" }, ...inside] };
      });
      return items.length ? [{ type: n.type, content: items }] : [];
    }
    return [];
  });
}

/** Only the known, safe parts of a document. Undefined when nothing is left. */
export function cleanRich(doc: unknown): RichDoc | undefined {
  const all = blocks((doc as Loose | null)?.content);
  const empty = (n?: RichNode) => n?.type === "paragraph" && !n.content;
  while (empty(all[0])) all.shift();
  while (empty(all.at(-1))) all.pop();
  return all.length ? { type: "doc", content: all } : undefined;
}

/** The words alone, a line for each paragraph. */
export function plainText(doc: RichDoc | undefined): string {
  const words = (n: RichNode) => (n.content ?? []).map((c) => (c.type === "hardBreak" ? "\n" : c.text)).join("");
  const lines = (nodes: RichNode[], indent = ""): string[] =>
    nodes.flatMap((n) => {
      if (n.type === "image") return [];
      if (n.type !== "bulletList" && n.type !== "orderedList") return [indent + words(n)];
      return n.content!.flatMap((item, i) => {
        const [first, ...rest] = lines(item.content!, "");
        return [`${indent}${n.type === "bulletList" ? "•" : `${i + 1}.`} ${first}`, ...rest.map((l) => `${indent}  ${l}`)];
      });
    });
  return lines(doc?.content ?? []).join("\n").trim();
}

const isPlain = (doc: RichDoc) => doc.content.every((n) => n.type === "paragraph" && (n.content ?? []).every((c) => c.type === "text" && !c.marks));

/** What the editor holds, as text: the formatted version, or else the plain words, a paragraph for each line. */
export function richValue(plain: unknown, doc: unknown): string {
  const words = typeof plain === "string" ? plain : "";
  const made = cleanRich(doc ?? { content: words.split("\n").map((l) => ({ type: "paragraph", content: l ? [{ type: "text", text: l }] : [] })) });
  return made ? JSON.stringify(made) : "";
}

/** What the database keeps of it: the plain words, and the document only when it has formatting. Throws the message for the form. */
export function parseRich(value: string, max: number): { plain: string; doc?: RichDoc } {
  let given: unknown;
  try {
    given = value ? JSON.parse(value) : undefined;
  } catch {
    throw "This text could not be read. Reload the page.";
  }
  const doc = cleanRich(given);
  const plain = plainText(doc);
  if (plain.length > max) throw `At most ${max} letters. This has ${plain.length}.`;
  if (doc && doc.content.filter((n) => n.type === "image").length > MAX_PICTURES) throw `At most ${MAX_PICTURES} pictures in one text.`;
  if (JSON.stringify(doc ?? "").length > 60000) throw "This text has too much formatting. Make it shorter.";
  return doc && !isPlain(doc) ? { plain, doc } : { plain };
}
