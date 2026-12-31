"use client";

import { useEffect, useRef, useState } from "react";
import { periksaForm, URUTAN_FORM, type EventFields, type GalatForm, type NamaForm, type NilaiForm } from "@/lib/kegiatan/input";
import { fokus, tombol, tombolUtama } from "../gaya";
import { Galat, type GalatUmum } from "./Galat";
import type { Jawaban } from "./kirim";

const KOSONG: NilaiForm = {
  judul: "",
  deskripsi: "",
  lokasi: "",
  penyelenggaraId: "",
  tanggalMulai: "",
  jamMulai: "",
  tanggalSelesai: "",
  jamSelesai: "",
};

// The API names the column's field; the form has two inputs for each time.
const FIELD_API: Record<string, NamaForm> = {
  judul: "judul",
  deskripsi: "deskripsi",
  lokasi: "lokasi",
  penyelenggaraId: "penyelenggaraId",
  eventStart: "tanggalMulai",
  eventEnd: "jamSelesai",
};

// Seen only: screen readers hear "required" from the control itself.
const bintang = <span aria-hidden="true" className="text-danger"> *</span>;

const masukan = `mt-1 min-h-11 w-full min-w-0 rounded-control border bg-surface px-3 text-body text-ink ${fokus}`;

type Props = {
  nilai?: NilaiForm;
  ormawa: { id: string; nama: string }[];
  /** True while saving or while the list is being reloaded. */
  sibuk: boolean;
  /** True while another event loads into the form: nothing can be typed. */
  terkunci: boolean;
  /** Focus the title when the form appears. */
  langsungIsi: boolean;
  onSimpan: (body: EventFields) => Promise<Jawaban | null>;
  onBatal: (() => void) | null;
  batalClass?: string;
  /** Filled with a test of whether anything differs from what was opened or saved. */
  berubahRef: React.RefObject<() => boolean>;
};

export function FormKegiatan({ nilai = KOSONG, ormawa, sibuk, terkunci, langsungIsi, onSimpan, onBatal, batalClass = "", berubahRef }: Props) {
  const form = useRef<HTMLFormElement>(null);
  const kotakUmum = useRef<HTMLDivElement>(null);
  const [galat, setGalat] = useState<GalatForm>({});
  const [umum, setUmum] = useState<GalatUmum | null>(null);
  // Bumped on each failure, so the focus moves even when the errors are the same.
  const [gagal, setGagal] = useState(0);

  const elemen = (nama: NamaForm) => form.current?.elements.namedItem(nama) as HTMLInputElement | null;

  // What the form held when it opened, or when it was last saved.
  const awal = useRef<string[]>([]);
  const isiForm = () => URUTAN_FORM.map((nama) => elemen(nama)?.value ?? "");

  useEffect(() => {
    awal.current = isiForm();
    // An incomplete date or time reads as empty, but it is still typed input.
    berubahRef.current = () =>
      isiForm().some((teks, i) => teks !== awal.current[i] || Boolean(elemen(URUTAN_FORM[i])?.validity.badInput));
    return () => {
      berubahRef.current = () => false;
    };
    // Only when the form appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (langsungIsi) elemen("judul")?.focus();
    // Only when the form appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (gagal === 0) return;
    const pertama = URUTAN_FORM.find((nama) => galat[nama]);
    if (pertama) elemen(pertama)?.focus();
    else kotakUmum.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gagal]);

  async function simpan(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sibuk || terkunci) return;
    const data = new FormData(event.currentTarget);
    const isi = Object.fromEntries(URUTAN_FORM.map((nama) => [nama, String(data.get(nama) ?? "")])) as NilaiForm;
    const rusak = new Set(URUTAN_FORM.filter((nama) => elemen(nama)?.validity.badInput));
    const hasil = periksaForm(isi, rusak);
    if (!hasil.ok) {
      setGalat(hasil.galat);
      setUmum(null);
      setGagal((n) => n + 1);
      return;
    }
    setGalat({});
    setUmum(null);
    const terkirim = isiForm();
    const jawaban = await onSimpan(hasil.body);
    if (!jawaban) return;
    if (jawaban.ok) {
      awal.current = terkirim;
      return;
    }
    const nama = jawaban.field ? FIELD_API[jawaban.field] : undefined;
    if (nama) setGalat({ [nama]: jawaban.pesan });
    else setUmum(jawaban);
    setGagal((n) => n + 1);
  }

  // Label, control, and the error under it, tied together for screen readers.
  const kontrol = (nama: NamaForm) => ({
    id: `f-${nama}`,
    name: nama,
    defaultValue: nilai[nama],
    "aria-invalid": galat[nama] ? true : undefined,
    "aria-describedby": galat[nama] ? `f-${nama}-galat` : undefined,
    className: `${masukan} ${galat[nama] ? "border-danger" : "border-border-control"}`,
  });
  const bidang = (nama: NamaForm, label: string, anak: React.ReactNode, wajib = false) => (
    <div className="min-w-0">
      <label htmlFor={`f-${nama}`} className="text-label">
        {label}
        {wajib && bintang}
      </label>
      {anak}
      {galat[nama] && <p id={`f-${nama}-galat`} className="mt-1 text-label text-danger">{galat[nama]}</p>}
    </div>
  );

  return (
    // method="post" keeps the fields out of the URL if JavaScript has not loaded.
    <form ref={form} method="post" noValidate onSubmit={simpan} aria-busy={terkunci}>
      <fieldset disabled={terkunci} className="min-w-0 space-y-4 disabled:opacity-60">
        <p className="text-label text-ink-muted">Tanda * berarti wajib diisi.</p>
        {bidang("judul", "Judul", <input {...kontrol("judul")} required maxLength={150} autoComplete="off" />, true)}
        <fieldset>
          <legend className="text-label">Mulai (WIB){bintang}</legend>
          <div className="mt-1 grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] items-start gap-3">
            {bidang("tanggalMulai", "Tanggal mulai", <input {...kontrol("tanggalMulai")} type="date" required />)}
            {bidang("jamMulai", "Jam mulai", <input {...kontrol("jamMulai")} type="time" required />)}
          </div>
        </fieldset>
        <fieldset>
          <legend className="text-label">Selesai (WIB, boleh kosong)</legend>
          <div className="mt-1 grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] items-start gap-3">
            {bidang("tanggalSelesai", "Tanggal selesai", <input {...kontrol("tanggalSelesai")} type="date" />)}
            {bidang("jamSelesai", "Jam selesai", <input {...kontrol("jamSelesai")} type="time" />)}
          </div>
        </fieldset>
        {bidang("lokasi", "Lokasi", <input {...kontrol("lokasi")} required maxLength={150} autoComplete="off" />, true)}
        {bidang(
          "penyelenggaraId",
          "Penyelenggara",
          <select {...kontrol("penyelenggaraId")} required>
            <option value="">Pilih penyelenggara</option>
            {ormawa.map((o) => (
              <option key={o.id} value={o.id}>{o.nama}</option>
            ))}
          </select>,
          true,
        )}
        {bidang("deskripsi", "Keterangan (boleh kosong)", <textarea {...kontrol("deskripsi")} rows={4} maxLength={2000} />)}
        {umum && <Galat galat={umum} ref={kotakUmum} />}
        <div className="flex flex-wrap gap-3">
          {/* aria-disabled keeps the focus on the button while it saves. */}
          <button type="submit" aria-disabled={sibuk} className={tombolUtama}>
            {sibuk ? "Menyimpan…" : "Simpan"}
          </button>
          {onBatal && (
            <button type="button" onClick={onBatal} className={`${tombol} ${batalClass}`}>Batal</button>
          )}
        </div>
      </fieldset>
    </form>
  );
}
