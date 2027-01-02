import { cleanRich, type RichNode } from "@perfume/shared/rich";
import { Photo } from "@/components/product/photo";

const inline = (nodes: RichNode[] = []) =>
  nodes.map((n, i) => {
    if (n.type === "hardBreak") return <br key={i} />;
    let text: React.ReactNode = n.text;
    for (const mark of n.marks ?? []) {
      if (mark.type === "bold") text = <strong className="font-semibold">{text}</strong>;
      if (mark.type === "italic") text = <em>{text}</em>;
      if (mark.type === "link") text = <a href={mark.attrs.href} target="_blank" rel="noopener noreferrer nofollow" className="underline underline-offset-4">{text}</a>;
    }
    return <span key={i}>{text}</span>;
  });

const blocks = (nodes: RichNode[] = [], Heading: "h2" | "h3" = "h3"): React.ReactNode =>
  nodes.map((n, i) => {
    if (n.type === "heading") return <Heading key={i} className={`type-h3 text-foreground ${Heading === "h3" ? "!text-xl" : "pt-4"}`}>{inline(n.content)}</Heading>;
    if (n.type === "image") return n.attrs && "src" in n.attrs && <Photo key={i} src={n.attrs.src} alt={n.attrs.alt} sizes="(min-width: 768px) 40vw, 100vw" className="aspect-[4/3] w-full rounded-2xl" />;
    if (n.type === "bulletList") return <ul key={i} className="list-disc space-y-1 pl-5">{blocks(n.content)}</ul>;
    if (n.type === "orderedList") return <ol key={i} className="list-decimal space-y-1 pl-5">{blocks(n.content)}</ol>;
    if (n.type === "listItem") return <li key={i}>{blocks(n.content)}</li>;
    return <p key={i} className="min-h-[1lh]">{inline(n.content)}</p>;
  });

/**
 * heading: h2 where the text is the page itself.
 * A text from the panel. With a formatted version, that one: built from its known parts (rich.ts), never from HTML.
 * It is checked again here, so a document that was changed elsewhere cannot bring anything else in.
 */
export function RichText({ text, doc, className = "", heading }: { text: string; doc?: unknown; className?: string; heading?: "h2" }) {
  const safe = doc ? cleanRich(doc) : undefined;
  return safe ? <div className={`space-y-3 break-words ${className}`}>{blocks(safe.content, heading)}</div> : <p className={`break-words whitespace-pre-line ${className}`}>{text}</p>;
}
