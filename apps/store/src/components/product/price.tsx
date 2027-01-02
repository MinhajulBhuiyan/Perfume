import { money } from "@/data/products";

/** A price. During a sale the normal price is crossed out before it. */
export function Price({ price, was, times = 1 }: { price: number; was: number | null; times?: number }) {
  return (
    <>
      {was !== null && (
        <>
          <span className="sr-only">Was </span>
          <s className="mr-[0.4em] text-[0.8em] font-normal text-muted-foreground">{money(was * times)}</s>
          <span className="sr-only">, now </span>
        </>
      )}
      {money(price * times)}
    </>
  );
}
