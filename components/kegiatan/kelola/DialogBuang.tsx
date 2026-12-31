"use client";

import { useEffect, useRef } from "react";
import { dialogKotak, tombol, tombolBahaya } from "../gaya";

/** Native modal dialog; mounted only while unsaved input is about to be dropped. */
export function DialogBuang({ onTutup, onBuang }: { onTutup: () => void; onBuang: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const batal = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    batal.current?.focus();
  }, []);

  return (
    <dialog ref={dialog} aria-labelledby="judul-buang" onClose={onTutup} className={dialogKotak}>
      <h2 id="judul-buang" className="text-title text-balance">Buang isian yang belum disimpan?</h2>
      <p className="mt-2 text-body">Isian di form akan hilang.</p>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button ref={batal} type="button" onClick={() => dialog.current?.close()} className={tombol}>
          Batal
        </button>
        <button
          type="button"
          onClick={() => {
            dialog.current?.close();
            onBuang();
          }}
          className={tombolBahaya}
        >
          Buang isian
        </button>
      </div>
    </dialog>
  );
}
