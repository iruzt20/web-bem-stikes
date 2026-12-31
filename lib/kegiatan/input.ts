// Shape and limits of a calendar event sent to /api/kegiatan, and the reading of
// the form's date and time fields. The database constraints stay the authority.
// Pure and without runtime imports: used by the Route Handlers, the form and the
// unit tests.

/** The columns the API reads back; "*" is rejected because of dibuat_oleh. */
export const EVENT_COLUMNS = "id, judul, deskripsi, event_start, event_end, lokasi, penyelenggara_id";

export type EventFields = {
  judul: string;
  deskripsi: string;
  eventStart: string;
  eventEnd: string | null;
  lokasi: string;
  penyelenggaraId: string;
};

export type InputError =
  | "data_tidak_valid"
  | "judul_tidak_valid"
  | "deskripsi_tidak_valid"
  | "mulai_tidak_valid"
  | "selesai_tidak_valid"
  | "selesai_sebelum_mulai"
  | "lokasi_tidak_valid"
  | "penyelenggara_tidak_valid";

export type Parsed<T> = { ok: true; value: T } | { ok: false; code: InputError };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ISO 8601 with an explicit offset. A time without one would be read in the
// server's zone, so it is rejected.
const ISO =
  /^(\d{4})-(\d{2})-(\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,6})?)?(?:Z|[+-](?:0\d|1[0-4]):[0-5]\d)$/;

function isTime(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = ISO.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (year < 2000 || year > 2099 || month < 1 || month > 12) return false;
  // Date.parse would roll 30 February over into March.
  return day >= 1 && day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** The trimmed text, or null when it is not a string or too long. */
function text(value: unknown, max: number): string | null {
  if (typeof value !== "string" || value.includes("\u0000")) return null;
  const trimmed = value.trim();
  // Counted in characters, as char_length does, not in UTF-16 units.
  return [...trimmed].length <= max ? trimmed : null;
}

const FIELDS: {
  [K in keyof EventFields]: { code: InputError; read: (value: unknown) => EventFields[K] | undefined };
} = {
  judul: { code: "judul_tidak_valid", read: (v) => text(v, 150) || undefined },
  deskripsi: { code: "deskripsi_tidak_valid", read: (v) => text(v, 2000) ?? undefined },
  eventStart: { code: "mulai_tidak_valid", read: (v) => (isTime(v) ? v : undefined) },
  eventEnd: { code: "selesai_tidak_valid", read: (v) => (v === null || isTime(v) ? v : undefined) },
  lokasi: { code: "lokasi_tidak_valid", read: (v) => text(v, 150) || undefined },
  penyelenggaraId: {
    code: "penyelenggara_tidak_valid",
    read: (v) => (typeof v === "string" && UUID.test(v) ? v.toLowerCase() : undefined),
  },
};

const isObject = (body: unknown): body is Record<string, unknown> =>
  typeof body === "object" && body !== null && !Array.isArray(body);

// Reads the named fields; every other key of the body is ignored.
function read(body: Record<string, unknown>, names: (keyof EventFields)[]): Parsed<Partial<EventFields>> {
  const value: Record<string, unknown> = {};
  for (const name of names) {
    const field = FIELDS[name].read(body[name]);
    if (field === undefined) return { ok: false, code: FIELDS[name].code };
    value[name] = field;
  }
  return { ok: true, value };
}

/** True when there is no end, or the end is not before the start. */
export function isOrdered(start: string, end: string | null): boolean {
  return end === null || Date.parse(end) >= Date.parse(start);
}

/** Body of POST. `deskripsi` and `eventEnd` are optional. */
export function parseNewEvent(body: unknown): Parsed<EventFields> {
  if (!isObject(body)) return { ok: false, code: "data_tidak_valid" };
  const parsed = read(
    { ...body, deskripsi: body.deskripsi ?? "", eventEnd: body.eventEnd ?? null },
    Object.keys(FIELDS) as (keyof EventFields)[],
  );
  if (!parsed.ok) return parsed;
  const value = parsed.value as EventFields;
  return isOrdered(value.eventStart, value.eventEnd)
    ? { ok: true, value }
    : { ok: false, code: "selesai_sebelum_mulai" };
}

/**
 * Body of PATCH: any subset of the fields, at least one. The order of the two
 * times is checked by the caller against the stored row.
 */
export function parseEventPatch(body: unknown): Parsed<Partial<EventFields>> {
  if (!isObject(body)) return { ok: false, code: "data_tidak_valid" };
  const names = (Object.keys(FIELDS) as (keyof EventFields)[]).filter((name) => body[name] !== undefined);
  if (names.length === 0) return { ok: false, code: "data_tidak_valid" };
  return read(body, names);
}

export type FormWaktu = {
  tanggalMulai: string;
  jamMulai: string;
  tanggalSelesai: string;
  jamSelesai: string;
};

// The form's date and time are WIB whatever zone the device is in: the offset is
// written here, and no Date object reads the fields.
const wib = (tanggal: string, jam: string) => `${tanggal}T${jam}:00+07:00`;

/**
 * The values of the form's date and time inputs as API times. An end time
 * without a date is on the start date; an end date without a time is rejected.
 */
export function dariFormWib(form: FormWaktu): Parsed<Pick<EventFields, "eventStart" | "eventEnd">> {
  const eventStart = wib(form.tanggalMulai, form.jamMulai);
  if (!isTime(eventStart)) return { ok: false, code: "mulai_tidak_valid" };

  let eventEnd: string | null = null;
  if (form.tanggalSelesai || form.jamSelesai) {
    eventEnd = wib(form.tanggalSelesai || form.tanggalMulai, form.jamSelesai);
    if (!isTime(eventEnd)) return { ok: false, code: "selesai_tidak_valid" };
  }

  return isOrdered(eventStart, eventEnd)
    ? { ok: true, value: { eventStart, eventEnd } }
    : { ok: false, code: "selesai_sebelum_mulai" };
}

export type NilaiForm = FormWaktu & { judul: string; deskripsi: string; lokasi: string; penyelenggaraId: string };
export type NamaForm = keyof NilaiForm;
export type GalatForm = Partial<Record<NamaForm, string>>;

/** The form's fields in the order they appear, for focusing the first error. */
export const URUTAN_FORM: readonly NamaForm[] = [
  "judul",
  "tanggalMulai",
  "jamMulai",
  "tanggalSelesai",
  "jamSelesai",
  "lokasi",
  "penyelenggaraId",
  "deskripsi",
];

// The same words as the API's answers (a unit test compares them).
export const PESAN_GALAT: Record<Exclude<InputError, "data_tidak_valid">, string> = {
  judul_tidak_valid: "Isi judul, maksimal 150 karakter.",
  deskripsi_tidak_valid: "Keterangan maksimal 2.000 karakter.",
  mulai_tidak_valid: "Isi tanggal dan jam mulai dengan benar.",
  selesai_tidak_valid: "Isi tanggal dan jam selesai dengan benar, atau kosongkan.",
  selesai_sebelum_mulai: "Waktu selesai tidak boleh sebelum waktu mulai.",
  lokasi_tidak_valid: "Isi lokasi, maksimal 150 karakter.",
  penyelenggara_tidak_valid: "Pilih penyelenggara yang aktif.",
};

/**
 * Checks every field at once. `rusak` names date and time inputs the browser
 * holds as incomplete: their value reads as empty, which must not pass as "no end".
 */
export function periksaForm(
  nilai: NilaiForm,
  rusak: ReadonlySet<NamaForm> = new Set(),
): { ok: true; body: EventFields } | { ok: false; galat: GalatForm } {
  const galat: GalatForm = {};
  for (const nama of ["judul", "lokasi", "penyelenggaraId", "deskripsi"] as const) {
    const parsed = parseEventPatch({ [nama]: nilai[nama] });
    if (!parsed.ok) galat[nama] = PESAN_GALAT[parsed.code as keyof typeof PESAN_GALAT];
  }

  const waktu = dariFormWib(nilai);
  const rusakMulai = (["tanggalMulai", "jamMulai"] as const).find((nama) => rusak.has(nama));
  const rusakSelesai = (["tanggalSelesai", "jamSelesai"] as const).find((nama) => rusak.has(nama));
  if (rusakMulai || (!waktu.ok && waktu.code === "mulai_tidak_valid")) {
    galat[rusakMulai ?? (nilai.tanggalMulai ? "jamMulai" : "tanggalMulai")] = PESAN_GALAT.mulai_tidak_valid;
  }
  if (rusakSelesai) galat[rusakSelesai] = PESAN_GALAT.selesai_tidak_valid;
  else if (!waktu.ok && waktu.code !== "mulai_tidak_valid") {
    const kosong = !nilai.jamSelesai || waktu.code === "selesai_sebelum_mulai";
    galat[kosong ? "jamSelesai" : "tanggalSelesai"] = PESAN_GALAT[waktu.code as keyof typeof PESAN_GALAT];
  }

  if (Object.keys(galat).length > 0 || !waktu.ok) return { ok: false, galat };
  const teks = { judul: nilai.judul.trim(), deskripsi: nilai.deskripsi.trim(), lokasi: nilai.lokasi.trim() };
  return { ok: true, body: { ...teks, penyelenggaraId: nilai.penyelenggaraId, ...waktu.value } };
}

type EventRow = {
  id: string;
  judul: string;
  deskripsi: string;
  event_start: string;
  event_end: string | null;
  lokasi: string;
  penyelenggara_id: string;
};

/** The API's representation of a stored row. */
export function toEvent(row: EventRow): EventFields & { id: string } {
  return {
    id: row.id,
    judul: row.judul,
    deskripsi: row.deskripsi,
    eventStart: row.event_start,
    eventEnd: row.event_end,
    lokasi: row.lokasi,
    penyelenggaraId: row.penyelenggara_id,
  };
}
