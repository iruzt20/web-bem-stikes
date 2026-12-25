// Shared by the admin page and its Route Handler. Only the shape is checked
// here; the rules are enforced by the RPC ubah_role.

export const ROLES = ["mahasiswa", "pengurus_ormawa", "pengurus_bem", "super_admin"] as const;

export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  mahasiswa: "Mahasiswa",
  pengurus_ormawa: "Pengurus Ormawa",
  pengurus_bem: "Pengurus BEM",
  super_admin: "Super Admin",
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

/** Reads `{ role, ormawaId }` from a request body; unknown fields are ignored. */
export function parseRoleChange(body: unknown): { role: Role; ormawaId: string | null } | null {
  if (typeof body !== "object" || body === null) return null;
  const { role, ormawaId = null } = body as Record<string, unknown>;
  if (!ROLES.includes(role as Role)) return null;
  if (ormawaId !== null && !isUuid(ormawaId)) return null;
  return { role: role as Role, ormawaId };
}
