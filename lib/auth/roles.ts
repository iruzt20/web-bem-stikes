// Which roles may see what, for display and early exits only. Real enforcement
// is in RLS and RPC. Pure functions, shared by proxy.ts, server code and the
// header.
import type { Role } from "../admin/role-change";

export const BEM_ROLES: readonly Role[] = ["pengurus_bem", "super_admin"];
export const SUPER_ADMIN_ROLES: readonly Role[] = ["super_admin"];
export const CONSULTATION_ROLES: readonly Role[] = ["pengurus_ormawa", "pengurus_bem", "super_admin"];

export function hasRole(role: Role | null, allowed: readonly Role[]): boolean {
  return role !== null && allowed.includes(role);
}

// Header menu. An item without `roles` is shown to everyone, guests included.
const MENU: readonly { label: string; href: string; roles?: readonly Role[] }[] = [
  { label: "Beranda", href: "/" },
  { label: "Kalender", href: "/kegiatan" },
  { label: "Karya", href: "/karya" },
  // { label: "Struktur", href: "/struktur" },
  // { label: "Dokumen", href: "/dokumen" },
  // { label: "Galeri", href: "/galeri" },
  { label: "Aspirasi", href: "/aspirasi" },
  { label: "Konsultasi", href: "/konsultasi", roles: CONSULTATION_ROLES },
  { label: "Kelola Kegiatan", href: "/bem/kegiatan", roles: BEM_ROLES },
  { label: "Kelola Pengguna", href: "/admin/pengguna", roles: SUPER_ADMIN_ROLES },
];

// Hiding a link is not a security measure: a hidden page can still be opened by
// its URL, so every protected page and endpoint checks access itself.
export function menuFor(role: Role | null) {
  return MENU.filter((item) => !item.roles || hasRole(role, item.roles));
}

const isUnder = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);

/** Request header that only proxy.ts may set; see lib/auth/require-role.ts. */
export const AUTH_UNAVAILABLE_HEADER = "x-auth-unavailable";

const UUID_PAGE = /^\/(kegiatan|karya)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Pages that never read the session, so proxy.ts does no session work for them:
 * exactly /kegiatan, /karya and their /[id] pages. The id must be a UUID, so
 * /karya/baru, /karya/saya and any page added later are not skipped.
 */
export function isSessionFreePath(pathname: string): boolean {
  return pathname === "/kegiatan" || pathname === "/karya" || UUID_PAGE.test(pathname);
}

/** Paths where proxy.ts redirects some visitors. */
export function isGuardedPath(pathname: string): boolean {
  return isUnder(pathname, "/admin") || isUnder(pathname, "/bem");
}

/**
 * Where proxy.ts sends a visitor, or null to let the request through. A signed
 * in visitor with the wrong role on /admin is let through on purpose: the page
 * shows its own "tidak berwenang" message.
 */
export function guardTarget(pathname: string, viewer: { role: Role | null } | null): "masuk" | "beranda" | null {
  if (!isGuardedPath(pathname)) return null;
  if (!viewer) return "masuk";
  if (isUnder(pathname, "/bem") && !hasRole(viewer.role, BEM_ROLES)) return "beranda";
  return null;
}
