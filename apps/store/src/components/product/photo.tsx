"use client";

import { useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { isRemote, photoFrame, productImage, type Product } from "@/data/products";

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

export function ProductPhoto({
  product,
  label = true,
  contain = false,
  ...props
}: Omit<Props, "src" | "alt"> & { product: Product; label?: boolean; contain?: boolean }) {
  const sample = !product.ownPhoto;
  return (
    <span className={cn("relative block", props.className)}>
      <Photo
        {...props}
        className="h-full w-full rounded-[inherit]"
        style={{ backgroundColor: photoFrame(product).tint }}
        imageClassName={cn(contain && "object-contain", props.imageClassName)}
        src={productImage(product)}
        alt={sample ? `Sample photograph, not the actual ${product.name} bottle` : `${product.name} bottle`}
      />
      {label && sample && (
        <span className="pointer-events-none type-small absolute bottom-2 left-1.5 rounded-full bg-background px-2 sm:bottom-3 sm:left-3 sm:px-3 py-0.5 whitespace-nowrap text-foreground">
          Sample image
        </span>
      )}
    </span>
  );
}
