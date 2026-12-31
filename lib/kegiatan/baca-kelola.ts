import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isUuid } from "@/lib/admin/role-change";
import { barisWaktuBertanggal, jamWib, sudahLewat, tanggalWib } from "@/lib/waktu";
import type { Database } from "@/types/database";
import { EVENT_COLUMNS, type NilaiForm } from "./input";
import { filterWaktu, halamanDari, jumlahHalaman, potongan } from "./kelola";

// The data of /bem/kegiatan, read with the viewer's own session (RLS applies).
const BATAS_MS = 2800;
const KOLOM = "id, judul, event_start, event_end, lokasi";

export type Baris = { id: string; judul: string; waktu: string[]; lokasi: string; lewat: boolean };
export type Ubahan = { id: string; nilai: NilaiForm };

export type DataKelola = {
  baris: Baris[];
  halaman: number;
  jumlahHalaman: number;
  ormawa: { id: string; nama: string }[];
  ubah: Ubahan | null;
  /** `?edit=` named an event that does not exist. */
  ubahHilang: boolean;
};

type Minta = { halaman: number; edit?: string; tampilkan?: string };

export async function bacaKelola(supabase: SupabaseClient<Database>, minta: Minta): Promise<DataKelola | null> {
  const { edit, tampilkan } = minta;
  const now = Date.now();
  const signal = AbortSignal.timeout(BATAS_MS);
  const filter = filterWaktu(now, tanggalWib(new Date(now).toISOString()));
  const hitung = () => supabase.from("calendar_events").select("id", { count: "exact", head: true }).abortSignal(signal);

  const [depan, lewat, aktif] = await Promise.all([
    hitung().or(filter.depan),
    hitung().or(filter.lewat),
    supabase.from("ormawa").select("id, nama").eq("aktif", true).order("nama").abortSignal(signal),
  ]);
  if (depan.error || lewat.error || aktif.error) return null;
  const jumlahDepan = depan.count ?? 0;
  const jumlahLewat = lewat.count ?? 0;
  const halamanAkhir = jumlahHalaman(jumlahDepan + jumlahLewat);

  // After a save: the page that holds the saved event.
  let halaman = minta.halaman;
  if (tampilkan && isUuid(tampilkan)) {
    const satu = await supabase
      .from("calendar_events")
      .select("event_start, event_end")
      .eq("id", tampilkan)
      .abortSignal(signal)
      .maybeSingle();
    if (satu.error) return null;
    if (satu.data) {
      const sudah = sudahLewat(satu.data.event_start, satu.data.event_end, now);
      const waktu = satu.data.event_start;
      const sebelum = await hitung()
        .or(sudah ? filter.lewat : filter.depan)
        .or(`event_start.${sudah ? "gt" : "lt"}.${waktu},and(event_start.eq.${waktu},id.lt.${tampilkan})`);
      if (sebelum.error) return null;
      halaman = halamanDari((sudah ? jumlahDepan : 0) + (sebelum.count ?? 0));
    }
  }
  halaman = Math.min(halaman, halamanAkhir);

  const rentang = potongan(halaman, jumlahDepan, jumlahLewat);
  const ambil = async (kelompok: "depan" | "lewat") => {
    const batas = rentang[kelompok];
    if (!batas) return [];
    const hasil = await supabase
      .from("calendar_events")
      .select(KOLOM)
      .or(filter[kelompok])
      .order("event_start", { ascending: kelompok === "depan" })
      .order("id")
      .range(...batas)
      .abortSignal(signal);
    return hasil.error ? null : hasil.data;
  };
  const [mendatang, berlalu] = await Promise.all([ambil("depan"), ambil("lewat")]);
  if (!mendatang || !berlalu) return null;

  const ormawa = aktif.data;
  let ubah: Ubahan | null = null;
  let ubahHilang = false;
  if (edit !== undefined) {
    const satu = isUuid(edit)
      ? await supabase.from("calendar_events").select(EVENT_COLUMNS).eq("id", edit).abortSignal(signal).maybeSingle()
      : { data: null, error: null };
    if (satu.error) return null;
    const agenda = satu.data;
    if (!agenda) ubahHilang = true;
    else {
      // The current organizer stays selectable even when it is inactive.
      if (!ormawa.some((o) => o.id === agenda.penyelenggara_id)) {
        const lama = await supabase.from("ormawa").select("id, nama").eq("id", agenda.penyelenggara_id).abortSignal(signal).maybeSingle();
        if (lama.error) return null;
        if (lama.data) ormawa.push({ id: lama.data.id, nama: `${lama.data.nama} (tidak aktif)` });
      }
      ubah = {
        id: agenda.id,
        nilai: {
          judul: agenda.judul,
          deskripsi: agenda.deskripsi,
          lokasi: agenda.lokasi,
          penyelenggaraId: agenda.penyelenggara_id,
          tanggalMulai: tanggalWib(agenda.event_start),
          jamMulai: jamWib(agenda.event_start),
          tanggalSelesai: agenda.event_end ? tanggalWib(agenda.event_end) : "",
          jamSelesai: agenda.event_end ? jamWib(agenda.event_end) : "",
        },
      };
    }
  }

  const baris = [...mendatang, ...berlalu].map((agenda) => ({
    id: agenda.id,
    judul: agenda.judul,
    waktu: barisWaktuBertanggal(agenda.event_start, agenda.event_end),
    lokasi: agenda.lokasi,
    lewat: sudahLewat(agenda.event_start, agenda.event_end, now),
  }));
  return { baris, halaman, jumlahHalaman: halamanAkhir, ormawa, ubah, ubahHilang };
}
