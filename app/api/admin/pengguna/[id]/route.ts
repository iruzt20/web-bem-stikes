import type { NextRequest } from "next/server";
import { isUuid, parseRoleChange } from "@/lib/admin/role-change";
import { jsonData, jsonError, rpcError } from "@/lib/api/responses";
import { isSameOrigin } from "@/lib/api/same-origin";
import { requireRole } from "@/lib/auth/require-role";
import { SUPER_ADMIN_ROLES } from "@/lib/auth/roles";

// Change the role and ormawa of an account. Who may do this is decided by the
// RPC ubah_role, which runs with the caller's session; the check before it only
// stops early.
export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/admin/pengguna/[id]">) {
  if (!isSameOrigin(request.headers)) return jsonError("asal_tidak_valid");

  const access = await requireRole(SUPER_ADMIN_ROLES);
  if (access.status === "guest") return jsonError("belum_masuk");
  if (access.status === "forbidden") return jsonError("tidak_berwenang");

  const { id } = await ctx.params;
  const change = parseRoleChange(await request.json().catch(() => null));
  if (!isUuid(id) || !change) return jsonError("data_tidak_valid");

  const { error } = await access.supabase.rpc("ubah_role", {
    p_user_id: id,
    p_role: change.role,
    p_ormawa_id: change.ormawaId ?? undefined,
  });
  if (error) return rpcError(error);

  return jsonData({ id, role: change.role, ormawaId: change.ormawaId });
}
