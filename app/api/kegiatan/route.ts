import { revalidatePath } from "next/cache";
import type { NextRequest } from "next/server";
import { databaseError, jsonData, jsonError } from "@/lib/api/responses";
import { isSameOrigin } from "@/lib/api/same-origin";
import { requireRole } from "@/lib/auth/require-role";
import { BEM_ROLES } from "@/lib/auth/roles";
import { EVENT_COLUMNS, parseNewEvent, toEvent } from "@/lib/kegiatan/input";

// Add a calendar event. The insert runs with the caller's session, so RLS
// decides who may do it; the role check before it only stops early.
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request.headers)) return jsonError("asal_tidak_valid");

  const access = await requireRole(BEM_ROLES);
  if (access.status === "guest") return jsonError("belum_masuk");
  if (access.status === "forbidden") return jsonError("tidak_berwenang");

  const input = parseNewEvent(await request.json().catch(() => null));
  if (!input.ok) return jsonError(input.code);
  const event = input.value;

  // A new event needs an active organizer. The foreign key only proves it exists.
  const organizer = await access.supabase
    .from("ormawa")
    .select("id")
    .eq("id", event.penyelenggaraId)
    .eq("aktif", true)
    .maybeSingle();
  if (organizer.error) return databaseError(organizer.error);
  if (!organizer.data) return jsonError("penyelenggara_tidak_valid");

  const { data, error } = await access.supabase
    .from("calendar_events")
    .insert({
      judul: event.judul,
      deskripsi: event.deskripsi,
      event_start: event.eventStart,
      event_end: event.eventEnd,
      lokasi: event.lokasi,
      penyelenggara_id: event.penyelenggaraId,
    })
    .select(EVENT_COLUMNS)
    .single();
  if (error) return databaseError(error);

  revalidatePath("/");
  revalidatePath("/kegiatan");

  return jsonData(toEvent(data));
}
