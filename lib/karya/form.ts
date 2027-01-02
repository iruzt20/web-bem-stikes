// Rules of the work form, checked in the browser before anything is sent. The
// server (lib/karya/input.ts) and the database stay the authority. Pure and
// without runtime imports.

export type Bentuk = "gambar" | "puisi";

export type IsiForm = {
  categoryId: string;
  judul: string;
  deskripsi: string;
  kontributor: string;
  isiPuisi: string;
};

export type NamaBidang = keyof IsiForm | "file";

/** Order on screen: the first field with an error gets the focus. */
export const URUTAN_BIDANG: NamaBidang[] = ["categoryId", "judul", "deskripsi", "kontributor", "isiPuisi", "file"];

export type GalatBidang = Partial<Record<NamaBidang, string>>;

export const BATAS = { judul: 150, deskripsi: 2000, kontributor: 200, isiPuisi: 5000 } as const;

/** Length as the server counts it. */
export const panjang = (teks: string) => [...teks.replace(/\r\n?/g, "\n").trim()].length;

const salah = (teks: string, maks: number) => panjang(teks) === 0 || panjang(teks) > maks;

export function periksaKarya(isi: IsiForm, bentuk: Bentuk | null, adaGambar: boolean): GalatBidang {
  const galat: GalatBidang = {};
  if (!bentuk) galat.categoryId = "Pilih kategori karya.";
  if (salah(isi.judul, BATAS.judul)) galat.judul = "Isi judul, maksimal 150 karakter.";
  if (salah(isi.deskripsi, BATAS.deskripsi)) galat.deskripsi = "Isi deskripsi, maksimal 2.000 karakter.";
  if (salah(isi.kontributor, BATAS.kontributor)) galat.kontributor = "Isi kontributor, maksimal 200 karakter.";
  if (bentuk === "puisi" && salah(isi.isiPuisi, BATAS.isiPuisi)) {
    galat.isiPuisi = panjang(isi.isiPuisi) ? "Isi puisi maksimal 5.000 karakter." : "Isi teks puisi.";
  }
  if (bentuk === "gambar" && !adaGambar) galat.file = "Unggah gambar karya.";
  return galat;
}

/**
 * Whether the stored cover is to be removed. Only a poem has a cover: a tick
 * left behind after switching to an illustration must not remove its image.
 */
export const buangSampul = (bentuk: Bentuk | null, dicentang: boolean) => dicentang && bentuk === "puisi";

/** The multipart body of POST and PATCH /api/karya. */
export function badanKarya(isi: IsiForm, bentuk: Bentuk, file: File | null, hapusGambar: boolean): FormData {
  const badan = new FormData();
  badan.set("categoryId", isi.categoryId);
  badan.set("judul", isi.judul);
  badan.set("deskripsi", isi.deskripsi);
  badan.set("kontributor", isi.kontributor);
  // An image work has no poem: the server clears a stored one.
  if (bentuk === "puisi") badan.set("isiPuisi", isi.isiPuisi);
  if (file) badan.set("file", file);
  else if (buangSampul(bentuk, hapusGambar)) badan.set("hapusGambar", "true");
  return badan;
}
