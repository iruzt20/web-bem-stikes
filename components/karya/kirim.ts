// One write to /api/karya, with every way it can fail turned into a message.
// XMLHttpRequest, because fetch does not report upload progress.

export type Jawaban =
  | { ok: true }
  | { ok: false; status: number; pesan: string; field?: string };

const BATAS_MS = 60_000;

// The write may have arrived even though the answer did not.
const PUTUS = {
  POST: 'Tidak dapat terhubung. Periksa koneksi Anda, lalu lihat "Karya saya" sebelum mengirim lagi.',
  PATCH: 'Tidak dapat terhubung. Periksa koneksi Anda, lalu lihat "Karya saya" sebelum mencoba lagi.',
  DELETE: "Tidak dapat terhubung. Periksa koneksi Anda, lalu muat ulang daftar sebelum mencoba lagi.",
};

/** `onKemajuan` receives the uploaded percentage, 0 to 100. */
export function kirimKarya(
  method: keyof typeof PUTUS,
  path: string,
  badan: FormData | null,
  onKemajuan?: (persen: number) => void,
): Promise<Jawaban> {
  return new Promise((selesai) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, `/api/karya${path}`);
    xhr.timeout = BATAS_MS;
    xhr.responseType = "json";
    if (onKemajuan) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) onKemajuan(Math.floor((event.loaded / event.total) * 100));
      };
    }
    xhr.onload = () => {
      const json = xhr.response;
      if (xhr.status >= 200 && xhr.status < 300 && typeof json?.id === "string") return selesai({ ok: true });
      selesai({
        ok: false,
        status: xhr.status,
        pesan: json?.error?.message ?? "Terjadi kesalahan. Coba lagi.",
        field: json?.error?.field,
      });
    };
    xhr.onerror = xhr.ontimeout = xhr.onabort = () => selesai({ ok: false, status: 0, pesan: PUTUS[method] });
    xhr.send(badan);
  });
}
