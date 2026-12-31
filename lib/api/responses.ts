// JSON responses of the /api/* Route Handlers, and the one place where database
// error codes become an HTTP status and an Indonesian message.

// code: [status, message, input field the message belongs to]
const ERRORS = {
  belum_masuk: [401, "Silakan masuk terlebih dahulu."],
  asal_tidak_valid: [403, "Permintaan ditolak."],
  tidak_berwenang: [403, "Anda tidak berwenang melakukan tindakan ini."],
  tidak_ditemukan: [404, "Data tidak ditemukan."],
  super_admin_terakhir: [409, "Super admin terakhir tidak bisa diturunkan."],
  data_tidak_valid: [422, "Data yang dikirim tidak valid."],
  role_tidak_valid: [422, "Peran tidak dikenal."],
  ormawa_wajib: [422, "Pilih ormawa untuk pengurus ormawa."],
  ormawa_tidak_boleh: [422, "Peran ini tidak memakai ormawa."],
  ormawa_tidak_ada: [422, "Ormawa tidak ditemukan atau tidak aktif."],
  ormawa_bem_tidak_valid: [422, "Pengurus BEM memakai peran Pengurus BEM, bukan pengurus ormawa."],
  pengguna_tidak_ada: [422, "Akun tidak ditemukan."],
  judul_tidak_valid: [422, "Isi judul, maksimal 150 karakter.", "judul"],
  deskripsi_tidak_valid: [422, "Keterangan maksimal 2.000 karakter.", "deskripsi"],
  mulai_tidak_valid: [422, "Isi tanggal dan jam mulai dengan benar.", "eventStart"],
  selesai_tidak_valid: [422, "Isi tanggal dan jam selesai dengan benar, atau kosongkan.", "eventEnd"],
  selesai_sebelum_mulai: [422, "Waktu selesai tidak boleh sebelum waktu mulai.", "eventEnd"],
  lokasi_tidak_valid: [422, "Isi lokasi, maksimal 150 karakter.", "lokasi"],
  penyelenggara_tidak_valid: [422, "Pilih penyelenggara yang aktif.", "penyelenggaraId"],
  kesalahan_server: [500, "Terjadi kesalahan. Coba lagi."],
  layanan_masuk_bermasalah: [503, "Layanan masuk sedang bermasalah. Coba lagi."],
} as const;

export type ErrorCode = keyof typeof ERRORS;

const noStore = { "Cache-Control": "private, no-store" };

export function jsonData(data: unknown) {
  return Response.json(data, { headers: noStore });
}

export function jsonError(code: ErrorCode) {
  const [status, message, field] = ERRORS[code];
  return Response.json({ error: { code, message, field } }, { status, headers: noStore });
}

// The answer for every requireRole status but "ok".
const DENIALS = {
  guest: "belum_masuk",
  forbidden: "tidak_berwenang",
  unavailable: "layanan_masuk_bermasalah",
} as const;

export const jsonDenied = (status: keyof typeof DENIALS) => jsonError(DENIALS[status]);

type DatabaseError = { code?: string; message: string };

/** Maps a PostgREST error from an RPC call. Unknown errors expose no detail. */
export function rpcError(error: DatabaseError) {
  if (error.code === "42501") return jsonError("tidak_berwenang");
  if (Object.hasOwn(ERRORS, error.message)) return jsonError(error.message as ErrorCode);
  return jsonError("kesalahan_server");
}

// Constraint names and NOT NULL columns of the tables written directly.
const CONSTRAINTS: Record<string, ErrorCode> = {
  calendar_events_judul_check: "judul_tidak_valid",
  calendar_events_deskripsi_check: "deskripsi_tidak_valid",
  calendar_events_lokasi_check: "lokasi_tidak_valid",
  calendar_events_waktu_check: "selesai_sebelum_mulai",
  calendar_events_penyelenggara_id_fkey: "penyelenggara_tidak_valid",
};

const REQUIRED_COLUMNS: Record<string, ErrorCode> = {
  judul: "judul_tidak_valid",
  event_start: "mulai_tidak_valid",
  lokasi: "lokasi_tidak_valid",
  penyelenggara_id: "penyelenggara_tidak_valid",
};

/**
 * Maps a PostgREST error from a direct table read or write. Constraint and data
 * errors become a 422 for the field concerned; the database text is never sent.
 */
export function databaseError(error: DatabaseError) {
  const code = error.code ?? "";
  if (code === "42501") return jsonError("tidak_berwenang");
  // 22xxx: invalid data; 23xxx: broken constraint.
  if (!code.startsWith("22") && !code.startsWith("23")) return jsonError("kesalahan_server");

  const constraint = /constraint "([^"]+)"/.exec(error.message)?.[1];
  const column = code === "23502" ? /column "([^"]+)"/.exec(error.message)?.[1] : undefined;
  return jsonError(
    (constraint && CONSTRAINTS[constraint]) || (column && REQUIRED_COLUMNS[column]) || "data_tidak_valid",
  );
}
