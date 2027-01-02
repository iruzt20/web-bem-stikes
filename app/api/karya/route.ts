import type { NextRequest } from "next/server";
import { ROLES } from "@/lib/admin/role-change";
import { readMultipart } from "@/lib/api/baca-multipart";
import { databaseError, jsonData, jsonDenied, jsonError } from "@/lib/api/responses";
import { isSameOrigin } from "@/lib/api/same-origin";
import { requireRole } from "@/lib/auth/require-role";
import { bersihkanGambar, MAX_IMAGE_BYTES } from "@/lib/karya/berkas";
import { checkContent, KARYA_COLUMNS, parseNewKarya, toKarya } from "@/lib/karya/input";
import { imagePath, removeImages, uploadImage } from "@/lib/karya/storage";

// Submit a work. Everything that can be checked is checked before the upload;
// RLS and the triggers of works decide the insert.
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request.headers)) return jsonError("asal_tidak_valid");

  const access = await requireRole(ROLES);
  if (access.status !== "ok") return jsonDenied(access.status);
  const { supabase, userId } = access;

  const body = await readMultipart(request);
  if (!body.ok) return jsonError(body.code);
  const input = parseNewKarya(body.form);
  if (!input.ok) return jsonError(input.code);
  const work = input.value;

  const category = await supabase
    .from("categories")
    .select("bentuk, aktif")
    .eq("id", work.categoryId)
    .eq("jenis", "karya")
    .maybeSingle();
  if (category.error) return databaseError(category.error);
  if (!category.data?.bentuk || !category.data.aktif) return jsonError("kategori_tidak_valid");

  const wrongContent = checkContent(category.data.bentuk, work.isiPuisi, work.file !== null);
  if (wrongContent) return jsonError(wrongContent);

  const id = crypto.randomUUID();
  let mediaPath: string | null = null;
  if (work.file) {
    if (work.file.size > MAX_IMAGE_BYTES) return jsonError("file_terlalu_besar");
    const image = bersihkanGambar(new Uint8Array(await work.file.arrayBuffer()));
    if (!image) return jsonError("file_tidak_valid");
    mediaPath = imagePath(userId, id, image.ext);
    const uploaded = await uploadImage(supabase, userId, mediaPath, image);
    if (uploaded !== "ok") return jsonError(uploaded);
  }

  const { data, error } = await supabase
    .from("works")
    .insert({
      id,
      judul: work.judul,
      deskripsi: work.deskripsi,
      kontributor: work.kontributor,
      category_id: work.categoryId,
      isi_puisi: work.isiPuisi,
      media_path: mediaPath,
    })
    .select(KARYA_COLUMNS)
    .single();
  if (error) {
    if (mediaPath) await removeImages(supabase, [mediaPath]);
    return databaseError(error);
  }

  return jsonData(toKarya(data));
}
