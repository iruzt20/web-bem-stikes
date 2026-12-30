// Which events belong to a month, with the month's boundaries in WIB. An event
// belongs to every month it touches; one that ends exactly at the first midnight
// of a month does not belong to that month.

/** `bulan` is a valid YYYY-MM. */
export function filterBulan(bulan: string) {
  const [year, month] = bulan.split("-").map(Number);
  const next = month === 12 ? `${year + 1}-01` : `${year}-${String(month + 1).padStart(2, "0")}`;
  const awal = `${bulan}-01T00:00:00+07:00`;
  return {
    /** For `.lt("event_start", ...)`. */
    sebelum: `${next}-01T00:00:00+07:00`,
    /** For `.or(...)`. */
    atau: `event_start.gte.${awal},event_end.gt.${awal}`,
  };
}
