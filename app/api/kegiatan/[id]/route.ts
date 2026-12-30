import { revalidatePath } from "next/cache";
import type { NextRequest } from "next/server";
import { isUuid } from "@/lib/admin/role-change";
import { databaseError, jsonData, jsonError } from "@/lib/api/responses";
import { isSameOrigin } from "@/lib/api/same-origin";
import { requireRole } from "@/lib/auth/require-role";
import { BEM_ROLES } from "@/lib/auth/roles";
import { EVENT_COLUMNS, isOrdered, parseEventPatch, toEvent } from "@/lib/kegiatan/input";

function refresh(id: string) {
  revalidatePath("/");
  revalidatePath("/kegiatan");
  revalidatePath(`/kegiatan/${id}`);
}

// Change some fields of an event. RLS decides who may do it.
export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/kegiatan/[id]">) {
  if (!isSameOrigin(request.headers)) return jsonError("asal_tidak_valid");

  const access = await requireRole(BEM_ROLES);
  if (access.status === "guest") return jsonError("belum_masuk");
  if (access.status === "forbidden") return jsonError("tidak_berwenang");

  const { id } = await ctx.params;
  if (!isUuid(id)) return jsonError("tidak_ditemukan");

  const input = parseEventPatch(await request.json().catch(() => null));
  if (!input.ok) return jsonError(input.code);
  const change = input.value;

  const stored = await access.supabase
    .from("calendar_events")
    .select("event_start, event_end, penyelenggara_id")
    .eq("id", id)
    .maybeSingle();
  if (stored.error) return databaseError(stored.error);
  if (!stored.data) return jsonError("tidak_ditemukan");

  // The time not sent keeps its stored value; the pair must still be in order.
  const start = change.eventStart ?? stored.data.event_start;
  const end = change.eventEnd === undefined ? stored.data.event_end : change.eventEnd;
  if (!isOrdered(start, end)) return jsonError("selesai_sebelum_mulai");

  // The current organizer may stay even when inactive; another one must be active.
  if (change.penyelenggaraId && change.penyelenggaraId !== stored.data.penyelenggara_id) {
    const organizer = await access.supabase
      .from("ormawa")
      .select("id")
      .eq("id", change.penyelenggaraId)
      .eq("aktif", true)
      .maybeSingle();
    if (organizer.error) return databaseError(organizer.error);
    if (!organizer.data) return jsonError("penyelenggara_tidak_valid");
  }

  // Keys left undefined are not sent, so those columns do not change.
  const { data, error } = await access.supabase
    .from("calendar_events")
    .update({
      judul: change.judul,
      deskripsi: change.deskripsi,
      event_start: change.eventStart,
      event_end: change.eventEnd,
      lokasi: change.lokasi,
      penyelenggara_id: change.penyelenggaraId,
    })
    .eq("id", id)
    .select(EVENT_COLUMNS)
    .maybeSingle();
  if (error) return databaseError(error);
  if (!data) return jsonError("tidak_ditemukan");

  refresh(id);
  return jsonData(toEvent(data));
}

export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/kegiatan/[id]">) {
  if (!isSameOrigin(request.headers)) return jsonError("asal_tidak_valid");

  const access = await requireRole(BEM_ROLES);
  if (access.status === "guest") return jsonError("belum_masuk");
  if (access.status === "forbidden") return jsonError("tidak_berwenang");

  const { id } = await ctx.params;
  if (!isUuid(id)) return jsonError("tidak_ditemukan");

  const { data, error } = await access.supabase
    .from("calendar_events")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) return databaseError(error);
  if (!data) return jsonError("tidak_ditemukan");

  refresh(id);
  return jsonData({ id });
}
