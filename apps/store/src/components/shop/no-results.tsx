import Link from "next/link";
import type { NoResults } from "@/lib/catalog";
import { named, type ListPage } from "./filters";

type Props = { list: ListPage; q: string; help: NoResults; filtered: boolean; onSearch: (q: string) => void; onClear: () => void; onUnfilter: () => void };

/** What to try when nothing matches. */
export function Nothing({ list, q, help, filtered, onSearch, onClear, onUnfilter }: Props) {
  return (
    <div className="mx-auto max-w-xl py-20 text-center" role="status">
      <p className="type-h2">{q ? <>Nothing found for “{q}”.</> : "Nothing matches yet."}</p>
      {help.close.length > 0 && (
        <div className="mt-6">
          <p className="text-muted-foreground">Did you mean</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {help.close.map((c) => (
              <button key={c.name} type="button" className="chip" onClick={() => onSearch(c.name)}>
                {c.name} <span className="ml-1 font-normal text-muted-foreground">{c.count}</span>
              </button>
            ))}
          </div>
        </div>
      )}
      {q && filtered && help.unfiltered > 0 && <p className="mt-6 text-muted-foreground">Without your filters there {help.unfiltered === 1 ? "is" : "are"} {help.unfiltered} {named(help.unfiltered, list)} for “{q}”.</p>}
      {q && !help.close.length && !help.unfiltered && <p className="mt-6 text-muted-foreground">Check the spelling, or try one word: a brand, a note such as rose, or a family such as woody.</p>}
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {q && filtered && help.unfiltered > 0 && <button type="button" className="btn btn-solid" onClick={onUnfilter}>Remove the filters</button>}
        <button type="button" className="btn btn-line" onClick={onClear}>{q && !filtered ? "See all perfumes" : "Clear filters"}</button>
        <Link href="/brands" className="btn btn-line">Browse brands</Link>
      </div>
    </div>
  );
}
