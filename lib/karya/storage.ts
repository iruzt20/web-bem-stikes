// The only code that writes to the private bucket karya. It acts with the
// caller's session, so the storage policies decide. Type imports only: the unit
// tests load this file directly.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { Gambar } from "./berkas";

type Client = SupabaseClient<Database>;

const BUCKET = "karya";
// The cap of the insert policy (jumlah_file_karya_lepas() < 10).
const CAP = 10;
const STALE_MS = 60 * 60 * 1000;
const PAGE = 100;

export const imagePath = (userId: string, workId: string, ext: Gambar["ext"]) =>
  `${userId}/${workId}/${crypto.randomUUID()}.${ext}`;

/**
 * Best effort. A file a work still points at is kept by the delete policy. The
 * path is not logged because it holds the account id.
 */
export async function removeImages(client: Client, paths: string[]) {
  if (paths.length === 0) return;
  const { error } = await client.storage.from(BUCKET).remove(paths);
  if (error) console.error("karya: unused files could not be removed");
}

async function listAll(client: Client, folder: string) {
  const entries = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await client.storage.from(BUCKET).list(folder, { limit: PAGE, offset });
    if (error) throw error;
    entries.push(...data);
    if (data.length < PAGE) return entries;
  }
}

// The caller's files that no work points at and that are older than one hour, so
// that an upload still in progress is not touched.
async function staleFiles(client: Client, userId: string) {
  const used = await client
    .from("works")
    .select("media_path")
    .eq("pengunggah_id", userId)
    .not("media_path", "is", null);
  if (used.error) throw used.error;
  const referenced = new Set(used.data.map((row) => row.media_path));

  const before = Date.now() - STALE_MS;
  const stale: string[] = [];
  for (const folder of await listAll(client, userId)) {
    for (const file of await listAll(client, `${userId}/${folder.name}`)) {
      const path = `${userId}/${folder.name}/${file.name}`;
      if (!referenced.has(path) && Date.parse(file.created_at ?? "") < before) stale.push(path);
    }
  }
  return stale;
}

export type UploadResult = "ok" | "batas_file_karya" | "tidak_berwenang" | "kesalahan_server";

/**
 * Stores a new file, never over an existing one. When the cap on unused files is
 * reached, the caller's old unused files are removed and the upload is tried
 * once more.
 */
export async function uploadImage(
  client: Client,
  userId: string,
  path: string,
  image: Gambar,
): Promise<UploadResult> {
  const send = () =>
    client.storage.from(BUCKET).upload(path, image.bytes, { contentType: image.contentType });

  const first = await send();
  if (!first.error) return "ok";

  // The cap is refused as a plain row-level security error, so ask for the count.
  const unused = await client.rpc("jumlah_file_karya_lepas");
  if (unused.error || unused.data < CAP) {
    return /row-level security/i.test(first.error.message) ? "tidak_berwenang" : "kesalahan_server";
  }
  try {
    await removeImages(client, await staleFiles(client, userId));
  } catch {
    console.error("karya: unused files could not be listed");
  }
  return (await send()).error ? "batas_file_karya" : "ok";
}
