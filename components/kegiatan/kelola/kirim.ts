// One write to /api/kegiatan, with every way it can fail turned into a message.

export type Jawaban =
  | { ok: true; id: string }
  | { ok: false; status: number; pesan: string; field?: string };

const BATAS_MS = 20000;

export async function kirim(method: "POST" | "PATCH" | "DELETE", path: string, body?: unknown): Promise<Jawaban> {
  try {
    const response = await fetch(`/api/kegiatan${path}`, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(BATAS_MS),
    });
    const json = await response.json().catch(() => null);
    if (response.ok && typeof json?.id === "string") return { ok: true, id: json.id };
    return {
      ok: false,
      status: response.status,
      pesan: json?.error?.message ?? "Terjadi kesalahan. Coba lagi.",
      field: json?.error?.field,
    };
  } catch {
    // The write may have arrived even though the answer did not.
    return {
      ok: false,
      status: 0,
      pesan: "Tidak dapat terhubung. Periksa koneksi Anda, lalu lihat daftar kegiatan sebelum mencoba lagi.",
    };
  }
}
