import { MISSING, type Lists } from "@perfume/shared/bulk";

export type Chosen = { q: string; brand: string; type: string; missing: string };

/** The three choices that the bulk edit and the download share. */
export function BulkSelects({ filters, lists, onChange }: { filters: Chosen; lists: Pick<Lists, "brands" | "type_id">; onChange?: (e: React.ChangeEvent<HTMLSelectElement>) => void }) {
  return (
    <>
      <select name="brand" defaultValue={filters.brand} onChange={onChange} aria-label="Brand" className="field w-auto max-w-full">
        <option value="">All brands</option>
        {lists.brands.map((b) => <option key={b}>{b}</option>)}
      </select>
      <select name="type" defaultValue={filters.type} onChange={onChange} aria-label="Product type" className="field w-auto max-w-full">
        <option value="">All types</option>
        {lists.type_id.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
      </select>
      <select name="missing" defaultValue={filters.missing} onChange={onChange} aria-label="Missing information" className="field w-auto max-w-full">
        <option value="">Missing or not</option>
        {Object.entries(MISSING).map(([k, label]) => <option key={k} value={k}>Missing: {label.toLowerCase()}</option>)}
      </select>
    </>
  );
}
