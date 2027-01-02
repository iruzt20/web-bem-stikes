"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { fokus, tombol, tombolUtama } from "@/components/kegiatan/gaya";
import { DialogHapusKarya } from "./DialogHapusKarya";

export type BarisSaya = { id: string; judul: string; status: string; alasan: string | null; diperbarui: string };

const STATUS: Record<string, [string, string]> = {
  menunggu: ["Menunggu", "border border-border bg-canvas text-ink-muted"],
  disetujui: ["Disetujui", "bg-success-tint text-success"],
  ditolak: ["Ditolak", "bg-danger-tint text-danger"],
};

// Fixed texts: the address only chooses one, it never supplies it.
const PESAN: Record<string, string> = {
  terkirim: "Karya terkirim dan menunggu pemeriksaan.",
  disimpan: "Perubahan disimpan.",
};

export function DaftarSaya({ karya, pesanAwal }: { karya: BarisSaya[]; pesanAwal?: string }) {
  const router = useRouter();
  const [pesan, setPesan] = useState(pesanAwal && Object.hasOwn(PESAN, pesanAwal) ? PESAN[pesanAwal] : "");
  const [hapus, setHapus] = useState<BarisSaya | null>(null);
  const kotakPesan = useRef<HTMLParagraphElement>(null);

  // A message that arrives with the page is not announced by itself.
  useEffect(() => {
    if (pesan) kotakPesan.current?.focus();
    // Again only when the message changes.
  }, [pesan]);

  return (
    <>
      <p ref={kotakPesan} tabIndex={-1} role="status" className={pesan ? `mt-4 rounded-control bg-success-tint p-3 text-body text-success wrap-break-word ${fokus}` : "sr-only"}>
        {pesan}
      </p>
      {karya.length === 0 ? (
        <div className="py-10">
          <p className="text-body">Anda belum mengirim karya.</p>
          <Link href="/karya/baru" className={`mt-4 ${tombolUtama}`}>Kirim karya</Link>
        </div>
      ) : (
        <ul className="mt-6 divide-y divide-border border-y border-border">
          {karya.map((item) => {
            const [label, gaya] = STATUS[item.status] ?? [item.status, STATUS.menunggu[1]];
            return (
              <li key={item.id} className="py-4 wrap-break-word lg:grid lg:grid-cols-[minmax(0,1fr)_12rem_15rem] lg:items-start lg:gap-x-6">
                <h2 className="text-body font-bold text-balance">{item.judul}</h2>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 lg:mt-0 lg:flex-col lg:items-start">
                  <span className={`inline-block rounded-full px-3 py-0.5 text-label ${gaya}`}>{label}</span>
                  <span className="text-label text-ink-muted">Diperbarui {item.diperbarui}</span>
                </div>
                <div className="mt-3 flex flex-wrap items-start gap-2 lg:col-start-3 lg:row-start-1 lg:mt-0">
                  {item.status === "menunggu" && (
                    <Link href={`/karya/saya?edit=${item.id}`} aria-label={`Ubah ${item.judul}`} className={tombol}>
                      Ubah
                    </Link>
                  )}
                  {item.status === "ditolak" && (
                    <Link href="/karya/baru" className={tombol}>Kirim karya baru</Link>
                  )}
                  {item.status === "disetujui" && (
                    <Link href={`/karya/${item.id}`} aria-label={`Lihat ${item.judul}`} className={tombol}>
                      Lihat
                    </Link>
                  )}
                  {item.status !== "disetujui" && (
                    <button type="button" onClick={() => setHapus(item)} aria-label={`Hapus ${item.judul}`} className={tombol}>
                      Hapus
                    </button>
                  )}
                </div>
                {item.status === "ditolak" && (
                  <div className="mt-3 max-w-[70ch] text-body lg:col-start-1">
                    <p className="whitespace-pre-line">
                      <span className="font-bold">Alasan:</span> {item.alasan}
                    </p>
                    <p className="mt-2 text-ink-muted">Karya yang ditolak tidak bisa diubah. Anda bisa mengirim karya baru.</p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {hapus && (
        <DialogHapusKarya
          karya={hapus}
          onTutup={(berubah) => {
            setHapus(null);
            if (berubah) router.refresh();
          }}
          onHilang={(teks) => {
            setHapus(null);
            setPesan(teks);
            router.refresh();
          }}
        />
      )}
    </>
  );
}
