import { revalidatePath, revalidateTag } from "next/cache";
import type { NextRequest } from "next/server";
import { isUuid } from "@/lib/admin/role-change";
import { jsonData, jsonDenied, jsonError, rpcError } from "@/lib/api/responses";
import { isSameOrigin } from "@/lib/api/same-origin";
import { requireRole } from "@/lib/auth/require-role";
import { BEM_ROLES } from "@/lib/auth/roles";
import { TAG_KARYA } from "@/lib/karya/baca";
import { parseReview } from "@/lib/karya/input";

// Approve, reject or withdraw a work. The RPC review_karya holds the rules.
export async function POST(request: NextRequest, ctx: RouteContext<"/api/karya/[id]/review">) {
  if (!isSameOrigin(request.headers)) return jsonError("asal_tidak_valid");

  const access = await requireRole(BEM_ROLES);
  if (access.status !== "ok") return jsonDenied(access.status);

  const { id } = await ctx.params;
  if (!isUuid(id)) return jsonError("tidak_ditemukan");

  const input = parseReview(await request.json().catch(() => null));
  if (!input.ok) return jsonError(input.code);
  const { status, updatedAt, alasan } = input.value;

  const { error } = await access.supabase.rpc("review_karya", {
    p_id: id,
    p_status: status,
    p_updated_at: updatedAt,
    p_alasan: alasan,
  });
  if (error) return rpcError(error);

  // The public list, detail and signed URLs are cached: expire them now, so a
  // withdrawn work is gone on the next request.
  revalidateTag(TAG_KARYA, { expire: 0 });
  revalidatePath("/");

  return jsonData({ id, status });
}
