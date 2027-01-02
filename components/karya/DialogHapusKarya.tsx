"use client";

import { useEffect, useRef, useState } from "react";
import { dialogKotak, tombol, tombolBahaya } from "@/components/kegiatan/gaya";
import { Galat, type GalatUmum } from "@/components/kegiatan/kelola/Galat";
import { kirimKarya } from "./kirim";

type Props = {
  karya: { id: string; judul: string; status: string };
  /** `berubah`: the server refused because the work is no longer as listed. */
  onTutup: (berubah: boolean) => void;
  /** The work is gone: deleted now, or already deleted. */
  onHilang: (pesan: string) => void;
};

/** Native modal dialog; mounted only while a deletion is being confirmed. */
export function DialogHapusKarya({ karya, onTutup, onHilang }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const batal = useRef<HTMLButtonElement>(null);
  const kotak = useRef<HTMLDivElement>(null);
  const berjalan = useRef(false);
  const berubah = useRef(false);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<GalatUmum | null>(null);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    batal.current?.focus();
  }, []);
  useEffect(() => {
    if (galat) kotak.current?.focus();
  }, [galat]);

  async function hapus() {
    if (berjalan.current) return;
    berjalan.current = true;
    setSibuk(true);
    setGalat(null);
    const jawaban = await kirimKarya("DELETE", `/${karya.id}`, null);
    berjalan.current = false;
    setSibuk(false);
    if (!jawaban.ok && jawaban.status !== 404) {
      berubah.current ||= jawaban.status === 409;
      return setGalat(jawaban);
    }
    // Close first, so the focus is free to move to the list.
    dialog.current?.close();
    onHilang(jawaban.ok ? `Karya "${karya.judul}" dihapus.` : `Karya "${karya.judul}" sudah tidak ada.`);
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="judul-hapus"
      // Escape closes the dialog, but not while the request is under way.
      onCancel={(event) => berjalan.current && event.preventDefault()}
      onClose={() => onTutup(berubah.current)}
      className={dialogKotak}
    >
      <h2 id="judul-hapus" className="text-title text-balance wrap-break-word">Hapus karya &quot;{karya.judul}&quot;?</h2>
      <p className="mt-2 text-body">
        Karya yang dihapus tidak bisa dikembalikan.
        {karya.status === "ditolak" && " Alasan penolakan ikut terhapus."}
      </p>
      {galat && <div className="mt-4"><Galat galat={galat} ref={kotak} /></div>}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button ref={batal} type="button" aria-disabled={sibuk} onClick={() => !berjalan.current && dialog.current?.close()} className={tombol}>
          Batal
        </button>
        <button type="button" aria-disabled={sibuk} onClick={hapus} className={tombolBahaya}>
          {sibuk ? "Menghapus…" : "Hapus"}
        </button>
      </div>
    </dialog>
  );
}
