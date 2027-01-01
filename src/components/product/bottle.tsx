import { useId } from "react";
import type { BottleShape, Product } from "@/data/products";

const bodies: Record<BottleShape, { d: string; neckY: number }> = {
  column: { d: "M118 130 h64 q14 0 14 14 v196 q0 14 -14 14 h-64 q-14 0 -14 -14 v-196 q0 -14 14 -14z", neckY: 130 },
  flacon: { d: "M128 130 h44 c4 34 50 40 50 92 v112 q0 20 -20 20 h-104 q-20 0 -20 -20 v-112 c0 -52 46 -58 50 -92z", neckY: 130 },
  orb: { d: "M150 148 c62 0 98 46 98 104 s-40 102 -98 102 s-98 -44 -98 -102 s36 -104 98 -104z", neckY: 149 },
  slab: { d: "M86 164 h128 q12 0 12 12 v166 q0 12 -12 12 h-128 q-12 0 -12 -12 v-166 q0 -12 12 -12z", neckY: 164 },
};

/** Illustrated stand-in used until real product photography is supplied. */
export function Bottle({
  shape,
  liquid,
  name,
  className,
}: {
  shape: BottleShape;
  liquid: string;
  name?: string;
  className?: string;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const { d, neckY } = bodies[shape];
  return (
    <svg
      viewBox="0 0 300 400"
      className={className}
      role="img"
      aria-label={name ? `Placeholder illustration of ${name}` : "Placeholder bottle illustration"}
    >
      <defs>
        <linearGradient id={`l${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity=".45" />
          <stop offset=".22" stopColor="#fff" stopOpacity=".22" />
          <stop offset=".55" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".55" />
        </linearGradient>
        <linearGradient id={`c${id}`} x1="0" x2="1">
          <stop offset="0" stopColor="#5d4a2c" />
          <stop offset=".3" stopColor="#f0dfb6" />
          <stop offset=".6" stopColor="#a8875a" />
          <stop offset="1" stopColor="#4a3a22" />
        </linearGradient>
        <radialGradient id={`s${id}`}>
          <stop offset="0" stopColor="#000" stopOpacity=".3" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`k${id}`}>
          <path d={d} />
        </clipPath>
      </defs>
      <ellipse cx="150" cy="358" rx="120" ry="16" fill={`url(#s${id})`} />
      <path d={d} fill={liquid} fillOpacity=".28" />
      <g clipPath={`url(#k${id})`}>
        <rect x="0" y={neckY + 42} width="300" height="400" fill={liquid} />
        <rect x="0" y={neckY + 42} width="300" height="3" fill="#fff" opacity=".35" />
        <rect x="0" y="0" width="300" height="400" fill={`url(#l${id})`} />
        <rect x="0" y="338" width="300" height="60" fill="#fff" opacity=".14" />
      </g>
      <path d={d} fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="1.5" />
      <rect x="133" y={neckY - 20} width="34" height="22" fill={`url(#c${id})`} />
      <rect x="120" y={neckY - 76} width="60" height="56" rx="5" fill={`url(#c${id})`} />
      <rect x="112" y="240" width="76" height="60" fill="#f3ede1" opacity=".94" />
      <text x="150" y="268" textAnchor="middle" fontSize="11" letterSpacing="2.5" fill="#1a1514" style={{ fontFamily: "var(--display)" }}>
        NOOR
      </text>
      <line x1="132" x2="168" y1="278" y2="278" stroke="#1a1514" strokeOpacity=".4" />
      <text x="150" y="290" textAnchor="middle" fontSize="6" letterSpacing="1.5" fill="#1a1514">
        PARFUM
      </text>
    </svg>
  );
}

/** Product visual: a real photo when supplied, otherwise the illustration. */
export function ProductImage({ product, className }: { product: Product; className?: string }) {
  if (product.image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={product.image} alt={product.name} className={`object-cover ${className ?? ""}`} />;
  }
  return <Bottle shape={product.shape} liquid={product.liquid} name={product.name} className={className} />;
}
