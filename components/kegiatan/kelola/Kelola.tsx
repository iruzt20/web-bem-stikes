"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import type { Baris, DataKelola } from "@/lib/kegiatan/baca-kelola";
import type { EventFields } from "@/lib/kegiatan/input";
import { fokus, tombol, tombolUtama } from "../gaya";
import { DialogBuang } from "./DialogBuang";
import { DialogHapus } from "./DialogHapus";
import { FormKegiatan } from "./FormKegiatan";
import { kirim } from "./kirim";
import { usePenjaga } from "./penjaga";

const DASAR = "/bem/kegiatan";
const alamat = (halaman: number, edit?: string) => {
  const query = new URLSearchParams();
  if (halaman > 1) query.set("halaman", String(halaman));
  if (edit) query.set("edit", edit);
  return query.size ? `${DASAR}?${query}` : DASAR;
};

// From 1280px the rows line up in columns under a visual header.
const KOLOM = "xl:grid xl:grid-cols-[minmax(0,1fr)_10.5rem_9rem_10rem] xl:gap-x-4";

export function Kelola({ baris, halaman, jumlahHalaman, ormawa, ubah, ubahHilang, tampilkan }: DataKelola & { tampilkan: string | null }) {
  const router = useRouter();
  const [memuat, mulai] = useTransition();
  // Another event, or the empty form, is on its way into the form.
  const [beralih, mulaiBeralih] = useTransition();
  const berjalan = useRef(false);
  const [menyimpan, setMenyimpan] = useState(false);
  // Below 1024px the add form is shown on request.
  const [tambah, setTambah] = useState(false);
  // Remounts the add form, emptied, after a successful save.
  const [nomor, setNomor] = useState(0);
  const [pesan, setPesan] = useState("");
  const [hapus, setHapus] = useState<Baris | null>(null);
  const judulDaftar = useRef<HTMLHeadingElement>(null);
  const fokusBaris = useRef<string | null>(null);
  const formTerbuka = tambah || ubah !== null;
  const berubah = useRef(() => false);
  const pindah = useCallback(
    (url: string, scroll: boolean) => mulaiBeralih(() => router.push(url, { scroll })),
    [router],
  );
  const penjaga = usePenjaga(DASAR, ubah?.id ?? null, berubah, pindah);

  // After a save, once the reloaded list holds the row.
  useEffect(() => {
    if (memuat || beralih || !fokusBaris.current) return;
    const elemen = document.getElementById(`baris-${fokusBaris.current}`);
    if (!elemen) return;
    fokusBaris.current = null;
    elemen.focus();
  }, [memuat, beralih, baris]);

  // A new address while editing also replaces what the form holds.
  const muatUlang = (url?: string) =>
    (url && ubah ? mulaiBeralih : mulai)(() => {
      if (url) router.replace(url, { scroll: false });
      router.refresh();
    });

  async function simpan(body: EventFields) {
    // A second press must not send a second request.
    if (berjalan.current) return null;
    berjalan.current = true;
    setMenyimpan(true);
    setPesan("");
    const jawaban = ubah ? await kirim("PATCH", `/${ubah.id}`, body) : await kirim("POST", "", body);
    berjalan.current = false;
    setMenyimpan(false);
    if (jawaban.ok) {
      // A question about dropping input that has now been saved.
      penjaga.tutup();
      setPesan(ubah ? `Perubahan pada "${body.judul}" disimpan.` : `Kegiatan "${body.judul}" ditambahkan.`);
      setTambah(false);
      if (!ubah) setNomor((n) => n + 1);
      fokusBaris.current = jawaban.id;
      muatUlang(`${DASAR}?tampilkan=${jawaban.id}`);
    }
    return jawaban;
  }

  function hilang(teks: string) {
    const sedangDiubah = hapus?.id === ubah?.id;
    setHapus(null);
    setPesan(teks);
    judulDaftar.current?.focus();
    muatUlang(sedangDiubah ? alamat(halaman) : undefined);
  }

  const batal = () => {
    setTambah(false);
    if (ubah) muatUlang(alamat(halaman));
  };

  return (
    <>
      {/* Always present, so that a new message is announced. */}
      <p role="status" className={pesan ? "sticky top-18 z-10 mt-4 rounded-control bg-success-tint p-3 text-body text-success wrap-break-word" : "sr-only"}>
        {pesan}
      </p>
      {ubahHilang && <p role="alert" className="mt-4 text-body text-danger">Kegiatan yang akan diubah tidak ditemukan.</p>}
      {!formTerbuka && (
        <button type="button" onClick={() => penjaga.minta(() => setTambah(true))} className={`mt-4 lg:hidden ${tombolUtama}`}>
          Tambah kegiatan
        </button>
      )}

      <div className="mt-6 flex flex-col gap-8 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        {/* Before the list in the page, so focus reaches it first; from 1024px it sits to the right. */}
        <section aria-labelledby="judul-form" className={`${formTerbuka ? "" : "hidden"} min-w-0 lg:col-start-2 lg:row-start-1 lg:block`}>
          <h2 id="judul-form" className="mb-4 text-title">{ubah ? "Ubah kegiatan" : "Tambah kegiatan"}</h2>
          {/* Always present, so that the wait is announced. */}
          <p role="status" className="sr-only">{beralih ? "Memuat form…" : ""}</p>
          <FormKegiatan
            key={ubah?.id ?? `baru-${nomor}-${tambah}`}
            nilai={ubah?.nilai}
            ormawa={ormawa}
            sibuk={menyimpan || memuat}
            terkunci={beralih}
            langsungIsi={formTerbuka}
            onSimpan={simpan}
            onBatal={formTerbuka ? () => penjaga.minta(batal) : null}
            berubahRef={berubah}
          />
        </section>

        <section aria-labelledby="judul-daftar" className="min-w-0 lg:col-start-1 lg:row-start-1">
          <h2 ref={judulDaftar} id="judul-daftar" tabIndex={-1} className={`text-title ${fokus}`}>Daftar kegiatan</h2>
          {baris.length === 0 ? (
            <p className="py-6 text-body">Belum ada agenda.</p>
          ) : (
            <>
              <div aria-hidden="true" className={`mt-3 hidden border-b border-border pb-2 text-label text-ink-muted ${KOLOM}`}>
                <span>Judul</span>
                <span>Waktu</span>
                <span>Lokasi</span>
                <span>Tindakan</span>
              </div>
              <ul>
                {/* Side padding keeps text off the edge of a tinted row; the margin keeps it aligned.
                    The line under a row is drawn inside that padding, so it ends with the content. */}
                {baris.map((agenda) => (
                  <li
                    key={agenda.id}
                    id={`baris-${agenda.id}`}
                    tabIndex={-1}
                    aria-current={ubah?.id === agenda.id ? "true" : undefined}
                    className={`relative -mx-3 scroll-mt-16 px-3 py-4 after:absolute after:inset-x-3 after:bottom-0 after:border-b after:border-border wrap-break-word tabular-nums ${KOLOM} ${ubah?.id === agenda.id || tampilkan === agenda.id ? "bg-blue-tint forced-colors:outline-2" : ""} ${fokus}`}
                  >
                    <div className="min-w-0">
                      <h3 className="text-body font-bold text-balance">{agenda.judul}</h3>
                      {agenda.lewat && <p className="mt-1 inline-block rounded-full border border-border bg-canvas px-3 py-0.5 text-label text-ink-muted">Sudah lewat</p>}
                    </div>
                    <p className="mt-1 text-label xl:mt-0">
                      {agenda.waktu.map((teks) => (
                        <span key={teks} className="block">{teks}</span>
                      ))}
                    </p>
                    <p className="mt-1 min-w-0 text-label text-ink-muted xl:mt-0">{agenda.lokasi}</p>
                    <div className="mt-3 flex flex-wrap items-start gap-2 xl:mt-0">
                      <Link href={alamat(halaman, agenda.id)} scroll={false} aria-label={`Ubah ${agenda.judul}`} className={tombol}>
                        Ubah
                      </Link>
                      <button type="button" onClick={() => setHapus(agenda)} aria-label={`Hapus ${agenda.judul}`} className={tombol}>
                        Hapus
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
          {jumlahHalaman > 1 && (
            <nav aria-label="Halaman daftar kegiatan" className="mt-4 flex items-center justify-between gap-3">
              {halaman > 1 ? <Link href={alamat(halaman - 1)} className={tombol}>Sebelumnya</Link> : <span />}
              <span className="text-label text-ink-muted">Halaman {halaman} dari {jumlahHalaman}</span>
              {halaman < jumlahHalaman ? <Link href={alamat(halaman + 1)} className={tombol}>Berikutnya</Link> : <span />}
            </nav>
          )}
        </section>
      </div>

      {hapus && <DialogHapus agenda={hapus} onTutup={() => setHapus(null)} onHilang={hilang} />}
      {penjaga.tunda && <DialogBuang onTutup={penjaga.tutup} onBuang={penjaga.tunda.lanjut} />}
    </>
  );
}
