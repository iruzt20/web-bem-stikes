// JSON responses of the /api/* Route Handlers, and the one place where database
// error codes become an HTTP status and an Indonesian message.

const ERRORS = {
  belum_masuk: [401, "Silakan masuk terlebih dahulu."],
  asal_tidak_valid: [403, "Permintaan ditolak."],
  tidak_berwenang: [403, "Anda tidak berwenang melakukan tindakan ini."],
  super_admin_terakhir: [409, "Super admin terakhir tidak bisa diturunkan."],
  data_tidak_valid: [422, "Data yang dikirim tidak valid."],
  role_tidak_valid: [422, "Peran tidak dikenal."],
  ormawa_wajib: [422, "Pilih ormawa untuk pengurus ormawa."],
  ormawa_tidak_boleh: [422, "Peran ini tidak memakai ormawa."],
  ormawa_tidak_ada: [422, "Ormawa tidak ditemukan atau tidak aktif."],
  ormawa_bem_tidak_valid: [422, "Pengurus BEM memakai peran Pengurus BEM, bukan pengurus ormawa."],
  pengguna_tidak_ada: [422, "Akun tidak ditemukan."],
  kesalahan_server: [500, "Terjadi kesalahan. Coba lagi."],
} as const;

export type ErrorCode = keyof typeof ERRORS;

const noStore = { "Cache-Control": "private, no-store" };

export function jsonData(data: unknown) {
  return Response.json(data, { headers: noStore });
}

export function jsonError(code: ErrorCode) {
  const [status, message] = ERRORS[code];
  return Response.json({ error: { code, message } }, { status, headers: noStore });
}

/** Maps a PostgREST error from an RPC call. Unknown errors expose no detail. */
export function rpcError(error: { code?: string; message: string }) {
  if (error.code === "42501") return jsonError("tidak_berwenang");
  if (Object.hasOwn(ERRORS, error.message)) return jsonError(error.message as ErrorCode);
  return jsonError("kesalahan_server");
}
