// Shape and limits of the requests to /api/karya, and the shape of a work in the
// answer. The database constraints stay the authority. Pure and without runtime
// imports: used by the Route Handlers and the unit tests.

/** The columns the API reads back; "*" is rejected because of reviewed_by. */
export const KARYA_COLUMNS =
  "id, judul, deskripsi, category_id, kontributor, isi_puisi, media_path, status, created_at, updated_at";

type KaryaRow = {
  id: string;
  judul: string;
  deskripsi: string;
  category_id: string;
  kontributor: string;
  isi_puisi: string | null;
  media_path: string | null;
  status: string;
  created_at: string;
  updated_at: string;
};

export const toKarya = (row: KaryaRow) => ({
  id: row.id,
  judul: row.judul,
  deskripsi: row.deskripsi,
  categoryId: row.category_id,
  kontributor: row.kontributor,
  isiPuisi: row.isi_puisi,
  mediaPath: row.media_path,
  status: row.status,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export type InputError =
  | "data_tidak_valid"
  | "judul_tidak_valid"
  | "deskripsi_karya_tidak_valid"
  | "kontributor_tidak_valid"
  | "kategori_tidak_valid"
  | "isi_puisi_tidak_valid"
  | "isi_puisi_wajib"
  | "isi_puisi_tidak_boleh"
  | "gambar_wajib"
  | "status_tidak_valid"
  | "alasan_tidak_valid";

export type Parsed<T> = { ok: true; value: T } | { ok: false; code: InputError };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Trimmed text with "\n" line ends (multipart sends "\r\n"), or null when it is
// not a string or too long. Counted in characters, as char_length does.
function text(value: unknown, max: number): string | null {
  if (typeof value !== "string" || value.includes("\u0000")) return null;
  const trimmed = value.replace(/\r\n?/g, "\n").trim();
  return [...trimmed].length <= max ? trimmed : null;
}

const REQUIRED = {
  judul: { max: 150, code: "judul_tidak_valid" },
  deskripsi: { max: 2000, code: "deskripsi_karya_tidak_valid" },
  kontributor: { max: 200, code: "kontributor_tidak_valid" },
} as const;

type TextName = keyof typeof REQUIRED;

export type KaryaChange = {
  judul?: string;
  deskripsi?: string;
  kontributor?: string;
  categoryId?: string;
  /** Null clears the poem. */
  isiPuisi?: string | null;
  file: File | null;
  hapusGambar: boolean;
};

export type NewKarya = Required<Omit<KaryaChange, "hapusGambar">>;

// A file input left empty sends a nameless file of 0 bytes.
function readFile(value: FormDataEntryValue | null): File | null | undefined {
  if (value === null) return null;
  if (typeof value === "string") return undefined;
  return value.size === 0 && (value.name === "" || value.name === "blob") ? null : value;
}

// Reads the fields that were sent; every other field of the form is ignored.
function read(form: FormData): Parsed<KaryaChange> {
  const file = readFile(form.get("file"));
  if (file === undefined) return { ok: false, code: "data_tidak_valid" };
  const value: KaryaChange = { file, hapusGambar: form.get("hapusGambar") === "true" };

  for (const name of Object.keys(REQUIRED) as TextName[]) {
    const raw = form.get(name);
    if (raw === null) continue;
    const { max, code } = REQUIRED[name];
    const field = text(raw, max);
    if (!field) return { ok: false, code };
    value[name] = field;
  }

  const categoryId = form.get("categoryId");
  if (categoryId !== null) {
    if (typeof categoryId !== "string" || !UUID.test(categoryId)) {
      return { ok: false, code: "kategori_tidak_valid" };
    }
    value.categoryId = categoryId.toLowerCase();
  }

  const isiPuisi = form.get("isiPuisi");
  if (isiPuisi !== null) {
    const field = text(isiPuisi, 5000);
    if (field === null) return { ok: false, code: "isi_puisi_tidak_valid" };
    value.isiPuisi = field || null;
  }

  return { ok: true, value };
}

/** Body of POST. `isiPuisi` and `file` depend on the category. */
export function parseNewKarya(form: FormData): Parsed<NewKarya> {
  const parsed = read(form);
  if (!parsed.ok) return parsed;
  const { judul, deskripsi, kontributor, categoryId, isiPuisi = null, file } = parsed.value;
  if (!judul) return { ok: false, code: "judul_tidak_valid" };
  if (!deskripsi) return { ok: false, code: "deskripsi_karya_tidak_valid" };
  if (!kontributor) return { ok: false, code: "kontributor_tidak_valid" };
  if (!categoryId) return { ok: false, code: "kategori_tidak_valid" };
  return { ok: true, value: { judul, deskripsi, kontributor, categoryId, isiPuisi, file } };
}

/** Body of PATCH: any subset of the fields, at least one change. */
export function parseKaryaPatch(form: FormData): Parsed<KaryaChange> {
  const parsed = read(form);
  if (!parsed.ok) return parsed;
  const { file, hapusGambar, ...fields } = parsed.value;
  if ((file && hapusGambar) || (!file && !hapusGambar && Object.keys(fields).length === 0)) {
    return { ok: false, code: "data_tidak_valid" };
  }
  return parsed;
}

/** The rule of the trigger periksa_karya, checked before anything is uploaded. */
export function checkContent(
  bentuk: string,
  isiPuisi: string | null,
  hasImage: boolean,
): InputError | null {
  if (bentuk === "puisi") return isiPuisi ? null : "isi_puisi_wajib";
  if (!hasImage) return "gambar_wajib";
  return isiPuisi ? "isi_puisi_tidak_boleh" : null;
}

export type Review = { status: "disetujui" | "ditolak"; updatedAt: string; alasan?: string };

// The form the database sends. It is passed back unchanged: a Date object would
// drop the microseconds and every review would look stale.
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/;

/** Body of POST /review. A missing reason is left to review_karya to refuse. */
export function parseReview(body: unknown): Parsed<Review> {
  if (typeof body !== "object" || body === null) return { ok: false, code: "data_tidak_valid" };
  const { status, updatedAt, alasan } = body as Record<string, unknown>;
  if (status !== "disetujui" && status !== "ditolak") return { ok: false, code: "status_tidak_valid" };
  if (typeof updatedAt !== "string" || !TIMESTAMP.test(updatedAt) || Number.isNaN(Date.parse(updatedAt))) {
    return { ok: false, code: "data_tidak_valid" };
  }
  if (status === "disetujui" || alasan === undefined || alasan === null) {
    return { ok: true, value: { status, updatedAt } };
  }
  const reason = text(alasan, 1000);
  if (reason === null) return { ok: false, code: "alasan_tidak_valid" };
  return { ok: true, value: { status, updatedAt, alasan: reason } };
}
