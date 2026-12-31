// Order and paging of /bem/kegiatan: upcoming events first (soonest first), then
// past ones (latest first). "Past" is the rule of the public list (sudahLewat).
// Pure and without imports.

export const PER_HALAMAN = 20;

/** `.or()` filters. `hariIni` is today's WIB date. */
export function filterWaktu(now: number, hariIni: string) {
  const kini = new Date(now).toISOString();
  const awalHari = `${hariIni}T00:00:00+07:00`;
  return {
    depan: `and(event_end.not.is.null,event_end.gte.${kini}),and(event_end.is.null,event_start.gte.${awalHari})`,
    lewat: `and(event_end.not.is.null,event_end.lt.${kini}),and(event_end.is.null,event_start.lt.${awalHari})`,
  };
}

type Rentang = [dari: number, sampai: number] | null;

/** Which rows of each group (for `.range()`) make up page `halaman`. */
export function potongan(halaman: number, jumlahDepan: number, jumlahLewat: number): { depan: Rentang; lewat: Rentang } {
  const awal = (halaman - 1) * PER_HALAMAN;
  const depan: Rentang = awal < jumlahDepan ? [awal, Math.min(jumlahDepan, awal + PER_HALAMAN) - 1] : null;
  const sisa = PER_HALAMAN - (depan ? depan[1] - depan[0] + 1 : 0);
  const dari = Math.max(0, awal - jumlahDepan);
  const lewat: Rentang = sisa > 0 && dari < jumlahLewat ? [dari, dari + sisa - 1] : null;
  return { depan, lewat };
}

export const jumlahHalaman = (jumlah: number) => Math.max(1, Math.ceil(jumlah / PER_HALAMAN));

/** The page of the row at position `urutan` (0-based) over both groups. */
export const halamanDari = (urutan: number) => Math.floor(urutan / PER_HALAMAN) + 1;
