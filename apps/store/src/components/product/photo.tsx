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
};

/** A photo that fills its box. Without one, or when it cannot be loaded, the box is plain grey. Give the box a size. */
export function Photo({ src, alt, sizes, className, imageClassName }: Props) {
  const [broken, setBroken] = useState("");
  const missing = !src || broken === src;
  return (
    <span className={cn("relative block overflow-hidden", className, missing && "bg-soft")} {...(missing && alt && { role: "img", "aria-label": alt })}>
      {!missing && <Image src={src} alt={alt} fill sizes={sizes} unoptimized={isRemote(src)} onError={() => setBroken(src)} className={cn("object-cover", imageClassName)} />}
    </span>
  );
}

/** A product's own photo: the whole bottle, on white. */
export function ProductPhoto({ product, place, className, imageClassName, ...props }: Omit<Props, "src" | "alt"> & { product: Product; place?: string }) {
  return <Photo {...props} src={product.image} alt={photoText(product, place)} className={cn("bg-white", className)} imageClassName={cn("object-contain", imageClassName)} />;
}
