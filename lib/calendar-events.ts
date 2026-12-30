export interface KalenderEvent {
  id: string;
  /** Start date in WIB, YYYY-MM-DD. */
  date: string;
  title: string;
  /** Organizer name; the label above the title. */
  kategori: string;
  waktu: string;
  lokasi: string;
  deskripsi: string;
}
