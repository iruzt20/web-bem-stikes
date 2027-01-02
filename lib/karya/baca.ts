import "server-only";
import { unstable_cache } from "next/cache";
import { connection } from "next/server";
import { createSupabaseAnonClient } from "@/lib/supabase/anon";
import { jendelaCache, MASA_URL } from "./tampil";

// Public reads of approved works, as `anon` (RLS applies). No session is read
// here, ever: the result is cached and shown to everyone. A review decision
// clears it through TAG_KARYA.

export const TAG_KARYA = "karya";
export const PER_HALAMAN = 12;
const BATAS_MS = 2800;

const KOLOM = "id, judul, deskripsi, kontributor, isi_puisi, media_path, categories(nama)";

export type Karya = {
  id: string;
  judul: string;
  deskripsi: string;
  kontributor: string;
  isiPuisi: string | null;
  kategori: string;
  /** Null for a work without an image, or when its URL could not be signed. */
  gambar: { url: string | null } | null;
};

type Baris = {
  id: string;
  judul: string;
  deskripsi: string;
  kontributor: string;
  isi_puisi: string | null;
  media_path: string | null;
  categories: { nama: string } | null;
};

type Hasil<T> = { ok: true; data: T } | { ok: false };

// A result to show but not to keep: unstable_cache stores nothing when the
// function throws.
class TanpaSimpan {
  constructor(readonly data: unknown) {}
}

async function simpan<T>(kunci: string[], baca: () => Promise<T>): Promise<Hasil<T>> {
  await connection();
  const cached = unstable_cache(baca, [TAG_KARYA, String(jendelaCache(Date.now())), ...kunci], {
    tags: [TAG_KARYA],
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const batas = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), BATAS_MS);
  });
  try {
    return { ok: true, data: await Promise.race([cached(), batas]) };
  } catch (error) {
    if (error instanceof TanpaSimpan) return { ok: true, data: error.data as T };
    return { ok: false };
  } finally {
    clearTimeout(timer);
  }
}

// Signs the images of the rows. `lengkap` is false when a URL is missing, for
// example when a file was removed in the dashboard.
async function denganGambar(supabase: ReturnType<typeof createSupabaseAnonClient>, rows: Baris[]) {
  const paths = rows.flatMap((row) => row.media_path ?? []);
  const urls = new Map<string, string>();
  if (paths.length > 0) {
    const { data, error } = await supabase.storage.from("karya").createSignedUrls(paths, MASA_URL);
    if (error) throw error;
    for (const item of data) if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
  }
  const karya: Karya[] = rows.map((row) => ({
    id: row.id,
    judul: row.judul,
    deskripsi: row.deskripsi,
    kontributor: row.kontributor,
    isiPuisi: row.isi_puisi,
    kategori: row.categories?.nama ?? "Karya",
    gambar: row.media_path ? { url: urls.get(row.media_path) ?? null } : null,
  }));
  return { karya, lengkap: urls.size === paths.length };
}

/** One page of approved works, newest first. */
export function bacaDaftar(halaman: number) {
  return simpan(["daftar", String(halaman)], async () => {
    const supabase = createSupabaseAnonClient();
    const from = (halaman - 1) * PER_HALAMAN;
    // One row more than shown tells whether there is a next page.
    const { data, error } = await supabase
      .from("works")
      .select(KOLOM)
      .eq("status", "disetujui")
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + PER_HALAMAN);
    if (error) throw error;
    const { karya, lengkap } = await denganGambar(supabase, data.slice(0, PER_HALAMAN));
    const hasil = { karya, adaBerikutnya: data.length > PER_HALAMAN };
    if (!lengkap || karya.length === 0) throw new TanpaSimpan(hasil);
    return hasil;
  });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One approved work, or null when there is none with this id. */
export async function bacaKarya(id: string): Promise<Hasil<Karya | null>> {
  if (!UUID.test(id)) return { ok: true, data: null };
  return simpan(["detail", id.toLowerCase()], async (): Promise<Karya | null> => {
    const supabase = createSupabaseAnonClient();
    const { data, error } = await supabase
      .from("works")
      .select(KOLOM)
      .eq("id", id)
      .eq("status", "disetujui")
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new TanpaSimpan(null);
    const { karya, lengkap } = await denganGambar(supabase, [data]);
    if (!lengkap) throw new TanpaSimpan(karya[0]);
    return karya[0];
  });
}
