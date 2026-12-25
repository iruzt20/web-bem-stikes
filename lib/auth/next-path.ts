// Guards the "next" redirect parameter against open redirects: only a path on
// this site is accepted, everything else falls back.
export function safeNextPath(value: unknown, fallback = "/"): string {
  if (typeof value !== "string" || !value.startsWith("/")) return fallback;
  // Browsers treat "\" like "/" and drop tabs and newlines inside URLs.
  if (/[\\\u0000-\u0020]/.test(value)) return fallback;

  const base = "http://internal.invalid";
  const url = new URL(value, base);
  // "//host" changes the origin; "/..//host" normalizes to a "//host" path.
  if (url.origin !== base || url.pathname.startsWith("//")) return fallback;

  return `${url.pathname}${url.search}${url.hash}`;
}
