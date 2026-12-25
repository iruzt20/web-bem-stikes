import type { NextRequest } from "next/server";
import { isUuid, parseRoleChange } from "@/lib/admin/role-change";
import { jsonData, jsonError, rpcError } from "@/lib/api/responses";
import { isSameOrigin } from "@/lib/api/same-origin";
import { createSupabaseServerClient } from "@/lib/supabase/server-session";

// Change the role and ormawa of an account. Who may do this is decided by the
// RPC ubah_role, which runs with the caller's session.
export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/admin/pengguna/[id]">) {
  if (!isSameOrigin(request.headers)) return jsonError("asal_tidak_valid");

  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return jsonError("belum_masuk");

  const { id } = await ctx.params;
  const change = parseRoleChange(await request.json().catch(() => null));
  if (!isUuid(id) || !change) return jsonError("data_tidak_valid");

  const { error } = await supabase.rpc("ubah_role", {
    p_user_id: id,
    p_role: change.role,
    p_ormawa_id: change.ormawaId ?? undefined,
  });
  if (error) return rpcError(error);

  return jsonData({ id, role: change.role, ormawaId: change.ormawaId });
}
