"use client";

import { useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { isRemote, photoText, type Product } from "@/data/products";

type Props = {
  src: string;
  alt: string;
  sizes: string;
  className?: string;
  imageClassName?: string;
  style?: React.CSSProperties;
};

/** A photo that fills its box, with a skeleton until it has loaded. Give the box a size. */
export function Photo({ src, alt, sizes, className, imageClassName, style }: Props) {
  const [loaded, setLoaded] = useState(false);
  return (
    <span style={style} className={cn("relative block overflow-hidden bg-blush", !loaded && "animate-pulse", className)}>
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        unoptimized={isRemote(src)}
        onLoad={() => setLoaded(true)}
        className={cn("object-cover transition-[opacity,scale,translate] duration-700", loaded ? "opacity-100" : "opacity-0", imageClassName)}
      />
    </span>
  );
}

/** A product's own photo: the whole bottle, on white. */
export function ProductPhoto({ product, place, imageClassName, ...props }: Omit<Props, "src" | "alt" | "style"> & { product: Product; place?: string }) {
  return <Photo {...props} src={product.image} alt={photoText(product, place)} style={{ backgroundColor: "#fff" }} imageClassName={cn("object-contain", imageClassName)} />;
}
