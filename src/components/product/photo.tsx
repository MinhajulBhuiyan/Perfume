"use client";

import { useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { productImage, type Product } from "@/data/products";

type Props = {
  src: string;
  alt: string;
  sizes: string;
  className?: string;
  imageClassName?: string;
  preload?: boolean;
};

/** A photo that fills its box, with a skeleton until it has loaded. Give the box a size. */
export function Photo({ src, alt, sizes, className, imageClassName, preload }: Props) {
  const [loaded, setLoaded] = useState(false);
  return (
    <span className={cn("relative block overflow-hidden bg-stage", !loaded && "animate-pulse", className)}>
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        preload={preload}
        fetchPriority={preload ? "high" : undefined}
        onLoad={() => setLoaded(true)}
        className={cn("object-cover transition-[opacity,scale,translate] duration-700", loaded ? "opacity-100" : "opacity-0", imageClassName)}
      />
    </span>
  );
}

export function ProductPhoto({
  product,
  label = true,
  ...props
}: Omit<Props, "src" | "alt"> & { product: Product; label?: boolean }) {
  const sample = !product.ownPhoto;
  return (
    <span className={cn("relative block", props.className)}>
      <Photo
        {...props}
        className="h-full w-full"
        src={productImage(product)}
        alt={sample ? `Sample photograph, not the actual ${product.name} bottle` : `${product.name} bottle`}
      />
      {label && sample && (
        <span className="pointer-events-none absolute bottom-2 left-2 bg-background px-2 py-1 text-xs text-foreground">
          Sample image
        </span>
      )}
    </span>
  );
}
