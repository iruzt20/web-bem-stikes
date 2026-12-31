import "server-only";
import { connection } from "next/server";
import { createSupabaseAnonClient } from "@/lib/supabase/anon";
import { batasBerikutnya } from "@/lib/waktu";
import { filterBulan } from "./bulan";

// Public reads of the calendar, as `anon` (RLS applies): no session is read, so
// they do not depend on Auth. connection() keeps them out of prerendering, so a
// change shows on the next page load. A query that does not answer is
// aborted so the page can show its error within about 3 seconds.
const BATAS_MS = 2800;

// dibuat_oleh is not readable, so the columns are listed.
const KOLOM = "id, judul, deskripsi, event_start, event_end, lokasi, ormawa(nama)";

export type Agenda = {
  id: string;
  judul: string;
  deskripsi: string;
  event_start: string;
  event_end: string | null;
  lokasi: string;
  ormawa: { nama: string } | null;
};

type Hasil<T> = { ok: true; data: T } | { ok: false };

/** The month's events in start order; for an empty month also the next event. */
export async function bacaBulan(bulan: string, now: number): Promise<Hasil<{ daftar: Agenda[]; berikutnya: Agenda | null }>> {
  await connection();
  try {
    const supabase = createSupabaseAnonClient();
    const signal = AbortSignal.timeout(BATAS_MS);
    const { sebelum, atau } = filterBulan(bulan);
    const month = await supabase
      .from("calendar_events")
      .select(KOLOM)
      .lt("event_start", sebelum)
      .or(atau)
      .order("event_start")
      .abortSignal(signal);
    if (month.error) return { ok: false };
    if (month.data.length > 0) return { ok: true, data: { daftar: month.data, berikutnya: null } };

    const next = await supabase
      .from("calendar_events")
      .select(KOLOM)
      .gt("event_start", batasBerikutnya(bulan, now))
      .order("event_start")
      .limit(1)
      .abortSignal(signal);
    if (next.error) return { ok: false };
    return { ok: true, data: { daftar: [], berikutnya: next.data[0] ?? null } };
  } catch {
    return { ok: false };
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One event, or null when there is none with this id. */
export async function bacaAgenda(id: string): Promise<Hasil<Agenda | null>> {
  if (!UUID.test(id)) return { ok: true, data: null };
  await connection();
  try {
    const supabase = createSupabaseAnonClient();
    const { data, error } = await supabase
      .from("calendar_events")
      .select(KOLOM)
      .eq("id", id)
      .abortSignal(AbortSignal.timeout(BATAS_MS))
      .maybeSingle();
    return error ? { ok: false } : { ok: true, data };
  } catch {
    return { ok: false };
  }
}
