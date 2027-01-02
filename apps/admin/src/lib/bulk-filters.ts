import { isMissing } from "@perfume/shared/bulk";

const one = (v: string | string[] | undefined | null) => (typeof v === "string" ? v : "").slice(0, 200);
type Params = Record<string, string | string[] | undefined>;

/** The filters in an address. Anything strange is ignored. */
export const readFilters = (p: Params) => ({ q: one(p.q), brand: one(p.brand), type: /^\d{1,15}$/.test(one(p.type)) ? one(p.type) : "", missing: isMissing(p.missing) ? p.missing : "" });
export const readPage = (v: Params[string]) => Math.min(10000, Math.max(1, Math.floor(Number(one(v)) || 1)));
