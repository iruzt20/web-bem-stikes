import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { Bentuk } from "./form";
import { MASA_URL } from "./tampil";

// What the signed-in pages of works read, with the viewer's own session (RLS
// applies). Never cached: no unstable_cache here, and the pages that call this
// read cookies, so they are rendered for each request.
const BATAS_MS = 2800;
const KOLOM =
  "id, judul, deskripsi, category_id, kontributor, isi_puisi, media_path, status, alasan_penolakan, updated_at";

type Client = SupabaseClient<Database>;

export type Kategori = { id: string; nama: string; bentuk: Bentuk };

/** The active work categories; null when they cannot be read. */
export async function bacaKategori(supabase: Client, tambahan?: string): Promise<Kategori[] | null> {
  const { data, error } = await supabase
    .from("categories")
    .select("id, nama, bentuk, aktif")
    .eq("jenis", "karya")
    .order("nama")
    .abortSignal(AbortSignal.timeout(BATAS_MS));
  if (error) return null;
  return data.flatMap((k) => {
    // The category a work already has stays selectable when it is inactive.
    if (!k.bentuk || (!k.aktif && k.id !== tambahan)) return [];
    return [{ id: k.id, nama: k.aktif ? k.nama : `${k.nama} (tidak aktif)`, bentuk: k.bentuk as Bentuk }];
  });
}

/** The caller's own works, newest first; null when they cannot be read. */
export async function bacaSaya(supabase: Client, userId: string) {
  // The filter is needed: RLS lets BEM and the super admin read every work.
  const { data, error } = await supabase
    .from("works")
    .select(KOLOM)
    .eq("pengunggah_id", userId)
    .order("created_at", { ascending: false })
    .order("id")
    .abortSignal(AbortSignal.timeout(BATAS_MS));
  return error ? null : data;
}

/** A signed URL of the caller's own image, for the edit form; null when refused. */
export async function tautanGambar(supabase: Client, path: string): Promise<string | null> {
  const { data } = await supabase.storage.from("karya").createSignedUrl(path, MASA_URL);
  return data?.signedUrl ?? null;
}
