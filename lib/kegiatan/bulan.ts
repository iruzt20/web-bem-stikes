// Which events belong to a month, with the month's boundaries in WIB. An event
// belongs to every month it touches; one that ends exactly at the first midnight
// of a month does not belong to that month.

/** The month `jumlah` months after a valid YYYY-MM; negative goes back. */
export function geserBulan(bulan: string, jumlah: number): string {
  const [year, month] = bulan.split("-").map(Number);
  const index = year * 12 + (month - 1) + jumlah;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/** The month to show: the `?bulan=` value when valid, otherwise `sekarang`. */
export function bulanAktif(param: string | string[] | undefined, sekarang: string): string {
  return typeof param === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(param) ? param : sekarang;
}

/** `bulan` is a valid YYYY-MM. */
export function filterBulan(bulan: string) {
  const next = geserBulan(bulan, 1);
  const awal = `${bulan}-01T00:00:00+07:00`;
  return {
    /** For `.lt("event_start", ...)`. */
    sebelum: `${next}-01T00:00:00+07:00`,
    /** For `.or(...)`. */
    atau: `event_start.gte.${awal},event_end.gt.${awal}`,
  };
}
