// Calendar times are stored as absolute timestamps and shown in WIB, whatever
// zone the server or browser is in.

const PARTS = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const SHORT_DATE = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  day: "numeric",
  month: "short",
  year: "numeric",
});

function parts(iso: string) {
  return Object.fromEntries(PARTS.formatToParts(new Date(iso)).map((part) => [part.type, part.value]));
}

/** The calendar date in WIB, as YYYY-MM-DD. */
export function tanggalWib(iso: string): string {
  const { year, month, day } = parts(iso);
  return `${year}-${month}-${day}`;
}

function jamWib(iso: string): string {
  const { hour, minute } = parts(iso);
  return `${hour}:${minute}`;
}

/**
 * Display lines for an event's time. The end is optional. A range over several
 * days is two lines, so it never breaks in the middle of a date.
 */
export function barisWaktu(start: string, end: string | null): string[] {
  if (!end || Date.parse(end) === Date.parse(start)) return [`${jamWib(start)} WIB`];
  if (tanggalWib(start) === tanggalWib(end)) return [`${jamWib(start)} - ${jamWib(end)} WIB`];
  const full = (iso: string) => `${SHORT_DATE.format(new Date(iso))} ${jamWib(iso)}`;
  return [`${full(start)} -`, `${full(end)} WIB`];
}

/** The same text on one line. */
export function rentangWaktu(start: string, end: string | null): string {
  return barisWaktu(start, end).join(" ");
}

// Rules of the agenda list (docs/design/specs/kegiatan.md). `now` is in epoch
// milliseconds.

const isoDari = (ms: number) => new Date(ms).toISOString();

/** With an end: past after the end. Without: past after its start day ends in WIB. */
export function sudahLewat(start: string, end: string | null, now: number): boolean {
  return end ? now > Date.parse(end) : tanggalWib(start) < tanggalWib(isoDari(now));
}

/** True on every WIB day the event covers. An end at midnight does not cover that day. */
export function berlangsungHariIni(start: string, end: string | null, now: number): boolean {
  const first = tanggalWib(start);
  const last = end && Date.parse(end) > Date.parse(start) ? tanggalWib(isoDari(Date.parse(end) - 1)) : first;
  const today = tanggalWib(isoDari(now));
  return first <= today && today <= last;
}

/** "Agenda berikutnya" starts after this: the later of now and the start of the shown month. */
export function batasBerikutnya(bulan: string, now: number): string {
  return isoDari(Math.max(now, Date.parse(`${bulan}-01T00:00:00+07:00`)));
}

const format = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", ...options });

const BULAN = format({ month: "long", year: "numeric" });
const BULAN_PENDEK = format({ month: "short" });
const HARI_PENDEK = format({ weekday: "short" });
const TANGGAL = format({ day: "numeric", month: "long", year: "numeric" });
const TANGGAL_HARI = format({ weekday: "long", day: "numeric", month: "long", year: "numeric" });

/** "Januari 2027" for a valid YYYY-MM. */
export const namaBulan = (bulan: string) => BULAN.format(new Date(`${bulan}-01T12:00:00+07:00`));
export const tanggalPanjang = (iso: string) => TANGGAL.format(new Date(iso));
export const tanggalDenganHari = (iso: string) => TANGGAL_HARI.format(new Date(iso));
export const hariPendek = (iso: string) => HARI_PENDEK.format(new Date(iso));
export const bulanPendek = (iso: string) => BULAN_PENDEK.format(new Date(iso));

/** "Jan", or "Jan 2027" when that year is not the current one in WIB. */
export function bulanDenganTahunLain(iso: string, now: number): string {
  const tahun = tanggalWib(iso).slice(0, 4);
  return tahun === tanggalWib(isoDari(now)).slice(0, 4) ? bulanPendek(iso) : `${bulanPendek(iso)} ${tahun}`;
}
