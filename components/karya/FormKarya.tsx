"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { fokus, tautan, tombol, tombolUtama } from "@/components/kegiatan/gaya";
import { DialogBuang } from "@/components/kegiatan/kelola/DialogBuang";
import { Galat, type GalatUmum } from "@/components/kegiatan/kelola/Galat";
import { usePenjaga } from "@/components/kegiatan/kelola/penjaga";
import {
  badanKarya,
  BATAS,
  buangSampul,
  panjang,
  periksaKarya,
  URUTAN_BIDANG,
  type GalatBidang,
  type IsiForm,
  type NamaBidang,
} from "@/lib/karya/form";
import type { Kategori } from "@/lib/karya/baca-saya";
import { BYTE_MAKS, perkecil } from "@/lib/karya/perkecil";
import { Gambar } from "./Gambar";
import { kirimKarya } from "./kirim";


/** The waiting work being edited. */
export type KaryaUbah = IsiForm & { id: string; adaGambar: boolean; gambarUrl: string | null };

const KOSONG: IsiForm = { categoryId: "", judul: "", deskripsi: "", kontributor: "", isiPuisi: "" };

// Seen only: screen readers hear "required" from the control itself.
const bintang = <span aria-hidden="true" className="text-danger"> *</span>;

const masukan = `mt-1 min-h-11 w-full min-w-0 rounded-control border bg-surface px-3 text-body text-ink ${fokus}`;

export function FormKarya({ kategori, ubah }: { kategori: Kategori[]; ubah?: KaryaUbah }) {
  const router = useRouter();
  const awal: IsiForm = ubah ?? KOSONG;
  const [isi, setIsi] = useState<IsiForm>(awal);
  // Kept here, not only in the input, so that it stays after an error.
  const [file, setFile] = useState<File | null>(null);
  const [hapusGambar, setHapusGambar] = useState(false);
  const [galat, setGalat] = useState<GalatBidang>({});
  const [umum, setUmum] = useState<GalatUmum | null>(null);
  const [tahap, setTahap] = useState<string | null>(null);
  // Bumped on each failure, so the focus moves even when the errors are the same.
  const [gagal, setGagal] = useState(0);
  const berjalan = useRef(false);
  const terkirim = useRef(false);
  const kotakUmum = useRef<HTMLDivElement>(null);

  const bentuk = kategori.find((k) => k.id === isi.categoryId)?.bentuk ?? null;
  const tanpaSampul = buangSampul(bentuk, hapusGambar);

  const berubah = useRef<() => boolean>(() => false);
  useEffect(() => {
    berubah.current = () =>
      !terkirim.current &&
      (file !== null || tanpaSampul || (Object.keys(KOSONG) as (keyof IsiForm)[]).some((nama) => isi[nama] !== awal[nama]));
  });
  const pindah = useCallback((url: string) => router.push(url), [router]);
  const penjaga = usePenjaga(ubah ? "/karya/saya" : "/karya/baru", ubah?.id ?? null, berubah, pindah);

  useEffect(() => {
    if (gagal === 0) return;
    const pertama = URUTAN_BIDANG.find((nama) => galat[nama]);
    if (pertama) document.getElementById(`f-${pertama}`)?.focus();
    else kotakUmum.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gagal]);

  function gagalkan(bidang: GalatBidang, lain: GalatUmum | null) {
    berjalan.current = false;
    setTahap(null);
    setGalat(bidang);
    setUmum(lain);
    setGagal((n) => n + 1);
  }

  async function kirim(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // A second press must not send a second request.
    if (berjalan.current) return;
    const salah = periksaKarya(isi, bentuk, file !== null || Boolean(ubah?.adaGambar && !tanpaSampul));
    if (!bentuk || Object.keys(salah).length > 0) return gagalkan(salah, null);
    berjalan.current = true;
    setGalat({});
    setUmum(null);

    let unggah = file;
    if (file) {
      setTahap("Menyiapkan gambar…");
      unggah = await perkecil(file);
      if (unggah.size > BYTE_MAKS) return gagalkan({ file: "Ukuran file maksimal 2 MB." }, null);
    }
    setTahap(unggah ? "Mengunggah 0%" : "Menyimpan…");
    const jawaban = await kirimKarya(
      ubah ? "PATCH" : "POST",
      ubah ? `/${ubah.id}` : "",
      badanKarya(isi, bentuk, unggah, tanpaSampul),
      unggah ? (persen) => setTahap(persen < 100 ? `Mengunggah ${persen}%` : "Menyimpan…") : undefined,
    );
    if (!jawaban.ok) {
      const nama = URUTAN_BIDANG.find((bidang) => bidang === jawaban.field);
      return gagalkan(nama ? { [nama]: jawaban.pesan } : {}, nama ? null : jawaban);
    }
    // The form stays locked while the next page loads.
    terkirim.current = true;
    penjaga.tutup();
    router.push(`/karya/saya?pesan=${ubah ? "disimpan" : "terkirim"}`);
  }

  const ganti = (nama: keyof IsiForm) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setIsi((lama) => ({ ...lama, [nama]: event.target.value }));

  // Label, control, and the error under it, tied together for screen readers.
  const kait = (nama: NamaBidang, petunjuk?: string) => ({
    id: `f-${nama}`,
    name: nama,
    "aria-invalid": galat[nama] ? true : undefined,
    "aria-describedby": [petunjuk, galat[nama] && `f-${nama}-galat`].filter(Boolean).join(" ") || undefined,
  });
  const garis = (nama: NamaBidang) => `${masukan} ${galat[nama] ? "border-danger" : "border-border-control"}`;
  const pesanGalat = (nama: NamaBidang) =>
    galat[nama] && <p id={`f-${nama}-galat`} className="mt-1 text-label text-danger">{galat[nama]}</p>;

  const gambarLama = ubah?.adaGambar && !file;

  return (
    <>
      {/* method="post" keeps the fields out of the URL if JavaScript has not loaded. */}
      <form method="post" noValidate onSubmit={kirim} className="mt-6 max-w-2xl space-y-5">
        <p className="text-label text-ink-muted">Tanda * berarti wajib diisi.</p>
        <fieldset aria-describedby={galat.categoryId ? "f-categoryId-galat" : undefined}>
          <legend className="text-label">Kategori{bintang}</legend>
          <div className="mt-1 flex flex-wrap gap-3">
            {kategori.map((k, i) => (
              <label key={k.id} className="inline-flex min-h-11 items-center gap-2 rounded-control border border-border-control bg-surface px-3 text-body has-checked:border-primary has-checked:bg-blue-tint">
                <input
                  type="radio"
                  name="categoryId"
                  id={i === 0 ? "f-categoryId" : undefined}
                  value={k.id}
                  checked={isi.categoryId === k.id}
                  onChange={ganti("categoryId")}
                  required
                  className={`size-4 accent-primary ${fokus}`}
                />
                {k.nama}
              </label>
            ))}
          </div>
          {pesanGalat("categoryId")}
        </fieldset>

        <div>
          <label htmlFor="f-judul" className="text-label">Judul{bintang}</label>
          <input {...kait("judul")} value={isi.judul} onChange={ganti("judul")} required maxLength={BATAS.judul} autoComplete="off" className={garis("judul")} />
          {pesanGalat("judul")}
        </div>
        <div>
          <label htmlFor="f-deskripsi" className="text-label">Deskripsi{bintang}</label>
          <textarea {...kait("deskripsi")} value={isi.deskripsi} onChange={ganti("deskripsi")} required rows={4} maxLength={BATAS.deskripsi} className={`py-2 ${garis("deskripsi")}`} />
          {pesanGalat("deskripsi")}
        </div>
        <div>
          <label htmlFor="f-kontributor" className="text-label">Kontributor{bintang}</label>
          <input {...kait("kontributor", "f-kontributor-petunjuk")} value={isi.kontributor} onChange={ganti("kontributor")} required maxLength={BATAS.kontributor} autoComplete="off" className={garis("kontributor")} />
          <p id="f-kontributor-petunjuk" className="mt-1 text-label text-ink-muted">Nama ini tampil untuk publik</p>
          {pesanGalat("kontributor")}
        </div>

        {bentuk === "puisi" && (
          <div>
            <label htmlFor="f-isiPuisi" className="text-label">Teks puisi{bintang}</label>
            <textarea {...kait("isiPuisi", "f-isiPuisi-hitung")} value={isi.isiPuisi} onChange={ganti("isiPuisi")} required rows={10} maxLength={BATAS.isiPuisi} className={`py-2 ${garis("isiPuisi")}`} />
            <p id="f-isiPuisi-hitung" className="mt-1 text-label text-ink-muted tabular-nums">
              {panjang(isi.isiPuisi).toLocaleString("id-ID")} / 5.000 karakter
            </p>
            {pesanGalat("isiPuisi")}
          </div>
        )}

        {bentuk && (
          <div>
            <label htmlFor="f-file" className="text-label">
              {bentuk === "puisi" ? "Sampul (boleh kosong)" : <>Gambar{!ubah?.adaGambar && bintang}</>}
            </label>
            {gambarLama && ubah && (
              <div className="mt-1 mb-2">
                <p className="text-label text-ink-muted">Gambar sekarang. Pilih file baru untuk menggantinya.</p>
                <div className="mt-1 max-w-60">
                  <Gambar url={ubah.gambarUrl} alt={`Gambar sekarang: ${ubah.judul}`} className="h-auto max-w-full rounded-box border border-border" bisaMuatUlang />
                </div>
              </div>
            )}
            <input
              {...kait("file", "f-file-petunjuk")}
              type="file"
              accept="image/png,image/jpeg"
              required={bentuk === "gambar" && !ubah?.adaGambar}
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              className={`mt-1 block min-h-11 w-full min-w-0 rounded-control text-body text-ink file:mr-3 file:min-h-11 file:rounded-control file:border file:border-border-control file:bg-surface file:px-4 file:text-label file:text-ink ${fokus}`}
            />
            <p id="f-file-petunjuk" className="mt-1 text-pretty text-label text-ink-muted">
              maksimal ukuran unggahan file 2 MB. jika ukuran file melebihi batas maksimal, compress file terlebih dahulu
            </p>
            {pesanGalat("file")}
            {bentuk === "puisi" && gambarLama && (
              <label className="mt-2 flex min-h-11 items-center gap-2 text-body">
                <input type="checkbox" checked={hapusGambar} onChange={(event) => setHapusGambar(event.target.checked)} className={`size-4 accent-primary ${fokus}`} />
                Hapus sampul saat disimpan
              </label>
            )}
          </div>
        )}

        {umum && (
          <Galat galat={umum} ref={kotakUmum}>
            {umum.status === 0 && (
              <a href="/karya/saya" target="_blank" rel="noreferrer" className={tautan}>
                Buka Karya saya (tab baru)
              </a>
            )}
          </Galat>
        )}

        {/* Always present, so that the progress is announced. */}
        <p role="status" className={tahap ? "text-label text-ink-muted tabular-nums" : "sr-only"}>{tahap}</p>
        <div className="flex flex-wrap gap-3">
          {/* aria-disabled keeps the focus on the button while it sends. */}
          <button type="submit" aria-disabled={tahap !== null} className={tombolUtama}>
            {ubah ? "Simpan perubahan" : "Kirim karya"}
          </button>
          {ubah && <Link href="/karya/saya" className={tombol}>Batal</Link>}
        </div>
      </form>
      {penjaga.tunda && <DialogBuang onTutup={penjaga.tutup} onBuang={penjaga.tunda.lanjut} />}
    </>
  );
}
