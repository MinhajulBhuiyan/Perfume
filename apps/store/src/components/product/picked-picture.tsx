"use client";

import { createContext, useContext, useState } from "react";

type Picked = { image: string; pick: (image: string) => void };
const PickedContext = createContext<Picked>({ image: "", pick: () => {} });

/** Around the pictures and the sizes of a product, so that choosing a size shows its picture. */
export function PickedPicture({ children }: { children: React.ReactNode }) {
  const [image, pick] = useState("");
  return <PickedContext value={{ image, pick }}>{children}</PickedContext>;
}

export const usePickedPicture = () => useContext(PickedContext);
