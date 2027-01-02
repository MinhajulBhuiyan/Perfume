import { Minus, Plus } from "lucide-react";

type Props = { qty: number; most: number; least?: number; name: string; onChange: (qty: number) => void; small?: boolean };

/** One less, the number, one more. name: of the product, for people who cannot see it. */
export function Quantity({ qty, most, least = 1, name, onChange, small }: Props) {
  const button = `grid cursor-pointer place-items-center hover:bg-soft disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent ${small ? "size-9" : "size-11"}`;
  return (
    <div role="group" aria-label={`Quantity of ${name}`} className="inline-flex shrink-0 items-center border">
      <button type="button" disabled={qty <= least} className={button} aria-label={`Remove one ${name}`} onClick={() => onChange(qty - 1)}><Minus className="size-3.5" /></button>
      <span className="type-small w-8 text-center font-semibold" aria-live="polite">{qty}</span>
      <button type="button" disabled={qty >= most} className={button} aria-label={`Add one ${name}`} onClick={() => onChange(qty + 1)}><Plus className="size-3.5" /></button>
    </div>
  );
}
