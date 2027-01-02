// Small rules of the public works pages. Pure, for the pages and unit tests.

/** How long one cached public read is used, in seconds. */
export const MASA_CACHE = 30 * 60;
/** Lifetime of a signed URL, in seconds: at least MASA_CACHE is left when served. */
export const MASA_URL = 60 * 60;

/**
 * The number of the current cache window. It is part of the cache key, so an
 * entry is never used after its window: Next would otherwise serve a stale
 * entry, with expired URLs, while it refreshes it.
 */
export const jendelaCache = (now: number) => Math.floor(now / (MASA_CACHE * 1000));

/** The page number of `?halaman=`; anything else is page 1. */
export function nomorHalaman(value: string | string[] | undefined): number {
  const page = typeof value === "string" && /^\d{1,4}$/.test(value) ? Number(value) : 1;
  return page >= 1 ? page : 1;
}

/** The first lines of a poem, for the list; a cut is marked on the last line. */
export function cuplikan(isi: string, baris: number): string {
  const lines = isi.split("\n");
  return lines.length > baris ? `${lines.slice(0, baris).join("\n").trimEnd()}…` : isi;
}
