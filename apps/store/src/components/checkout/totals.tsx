import { money } from "@/data/products";

type Props = { subtotal: number; delivery?: number; discount?: number; total: number; vatRate: number | null; vat?: number | null };

/** The lines under an order. delivery: undefined while it is not chosen yet. */
export function Totals({ subtotal, delivery, discount = 0, total, vatRate, vat }: Props) {
  const rows = [["Subtotal", money(subtotal)], ...(discount ? [["Discount", `− ${money(discount)}`]] : []), ["Delivery", delivery === undefined ? "Not chosen yet" : delivery ? money(delivery) : "Free"]];
  return (
    <dl className="type-body mt-6 space-y-2">
      {rows.map(([name, value]) => (
        <div key={name} className="flex justify-between gap-4">
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
      <div className="flex justify-between gap-4 border-t pt-3 text-lg font-medium">
        <dt>Total</dt>
        <dd>{money(total)}</dd>
      </div>
      {vatRate !== null && <div className="type-small flex justify-between gap-4 text-muted-foreground"><dt>Includes VAT ({vatRate}%)</dt><dd>{money(vat ?? (total * vatRate) / (100 + vatRate))}</dd></div>}
    </dl>
  );
}
