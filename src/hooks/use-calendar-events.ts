"use client";

import { useEffect, useState } from "react";
import type { KalenderEvent } from "@/lib/calendar-events";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { rentangWaktu, tanggalWib } from "@/lib/waktu";

const LOAD_ERROR = "Agenda tidak dapat dimuat. Coba muat ulang halaman.";

interface CalendarEventRow {
  id: string;
  judul: string;
  deskripsi: string;
  event_start: string;
  event_end: string | null;
  lokasi: string;
  ormawa: { nama: string } | null;
}

function fromRow(row: CalendarEventRow): KalenderEvent {
  return {
    id: row.id,
    date: tanggalWib(row.event_start),
    title: row.judul,
    kategori: row.ormawa?.nama ?? "",
    waktu: rentangWaktu(row.event_start, row.event_end),
    lokasi: row.lokasi,
    deskripsi: row.deskripsi,
  };
}

/** Read-only list of calendar events, ordered by start time. */
export function useCalendarEvents() {
  const supabase = getSupabaseBrowserClient();
  const [events, setEvents] = useState<KalenderEvent[]>([]);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [error, setError] = useState(supabase ? "" : LOAD_ERROR);

  useEffect(() => {
    if (!supabase) return;
    let active = true;

    const loadEvents = async () => {
      const { data, error: queryError } = await supabase
        .from("calendar_events")
        // dibuat_oleh is not readable, so the columns are listed.
        .select("id,judul,deskripsi,event_start,event_end,lokasi,ormawa(nama)")
        .order("event_start", { ascending: true });
      if (!active) return;

      if (queryError) {
        setError(LOAD_ERROR);
      } else {
        setEvents((data as unknown as CalendarEventRow[]).map(fromRow));
      }
      setLoading(false);
    };

    void loadEvents();
    return () => {
      active = false;
    };
  }, [supabase]);

  return { events, loading, error };
}
