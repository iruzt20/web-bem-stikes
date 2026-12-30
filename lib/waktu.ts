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

/** Display text for an event's time. The end is optional. */
export function rentangWaktu(start: string, end: string | null): string {
  if (!end || Date.parse(end) === Date.parse(start)) return `${jamWib(start)} WIB`;
  if (tanggalWib(start) === tanggalWib(end)) return `${jamWib(start)} - ${jamWib(end)} WIB`;
  const full = (iso: string) => `${SHORT_DATE.format(new Date(iso))} ${jamWib(iso)}`;
  return `${full(start)} - ${full(end)} WIB`;
}
