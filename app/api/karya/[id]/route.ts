import type { NextRequest } from "next/server";
import { isUuid, ROLES } from "@/lib/admin/role-change";
import { readMultipart } from "@/lib/api/baca-multipart";
import { databaseError, jsonData, jsonDenied, jsonError } from "@/lib/api/responses";
import { isSameOrigin } from "@/lib/api/same-origin";
import { requireRole } from "@/lib/auth/require-role";
import { bersihkanGambar, MAX_IMAGE_BYTES } from "@/lib/karya/berkas";
import { checkContent, KARYA_COLUMNS, parseKaryaPatch, toKarya } from "@/lib/karya/input";
import { imagePath, removeImages, uploadImage } from "@/lib/karya/storage";

type Context = RouteContext<"/api/karya/[id]">;

// The signed-in caller's own work. RLS decides what is visible and what may be
// written; this only chooses the right answer for the rest.
async function ownWork(request: NextRequest, ctx: Context) {
  if (!isSameOrigin(request.headers)) return { denied: jsonError("asal_tidak_valid") };

  const access = await requireRole(ROLES);
  if (access.status !== "ok") return { denied: jsonDenied(access.status) };

  const { id } = await ctx.params;
  if (!isUuid(id)) return { denied: jsonError("tidak_ditemukan") };

  const { data, error } = await access.supabase
    .from("works")
    .select("id, pengunggah_id, status, category_id, isi_puisi, media_path")
    .eq("id", id)
    .maybeSingle();
  if (error) return { denied: databaseError(error) };
  if (!data) return { denied: jsonError("tidak_ditemukan") };
  if (data.pengunggah_id !== access.userId) return { denied: jsonError("tidak_berwenang") };

  return { supabase: access.supabase, userId: access.userId, work: data };
}

// Change a waiting work, its image included. A new file gets a new name; the old
// one is removed only after the row points at the new one.
export async function PATCH(request: NextRequest, ctx: Context) {
  const owned = await ownWork(request, ctx);
  if (owned.denied) return owned.denied;
  const { supabase, userId, work } = owned;
  if (work.status !== "menunggu") return jsonError("status_tidak_sesuai");

  const body = await readMultipart(request);
  if (!body.ok) return jsonError(body.code);
  const input = parseKaryaPatch(body.form);
  if (!input.ok) return jsonError(input.code);
  const change = input.value;

  const categoryId = change.categoryId ?? work.category_id;
  const category = await supabase
    .from("categories")
    .select("bentuk, aktif")
    .eq("id", categoryId)
    .eq("jenis", "karya")
    .maybeSingle();
  if (category.error) return databaseError(category.error);
  // The current category may stay even when inactive; another one must be active.
  if (!category.data?.bentuk || (!category.data.aktif && categoryId !== work.category_id)) {
    return jsonError("kategori_tidak_valid");
  }
  const { bentuk } = category.data;

  // An image work has no poem: switching to it clears the stored one.
  const isiPuisi =
    change.isiPuisi !== undefined ? change.isiPuisi : bentuk === "gambar" ? null : work.isi_puisi;
  const keepsImage = work.media_path !== null && !change.hapusGambar;
  const wrongContent = checkContent(bentuk, isiPuisi, change.file !== null || keepsImage);
  if (wrongContent) return jsonError(wrongContent);

  let newPath: string | null = null;
  if (change.file) {
    if (change.file.size > MAX_IMAGE_BYTES) return jsonError("file_terlalu_besar");
    const image = bersihkanGambar(new Uint8Array(await change.file.arrayBuffer()));
    if (!image) return jsonError("file_tidak_valid");
    newPath = imagePath(userId, work.id, image.ext);
    const uploaded = await uploadImage(supabase, userId, newPath, image);
    if (uploaded !== "ok") return jsonError(uploaded);
  }

  // Keys left undefined are not sent, so those columns do not change.
  const { data, error } = await supabase
    .from("works")
    .update({
      judul: change.judul,
      deskripsi: change.deskripsi,
      kontributor: change.kontributor,
      category_id: change.categoryId,
      isi_puisi: isiPuisi,
      media_path: newPath ?? (change.hapusGambar ? null : undefined),
    })
    .eq("id", work.id)
    .select(KARYA_COLUMNS)
    .maybeSingle();
  // No row: the work was reviewed or deleted since it was read above.
  if (error || !data) {
    if (newPath) await removeImages(supabase, [newPath]);
    return error ? databaseError(error) : jsonError("berubah");
  }

  if (work.media_path && work.media_path !== data.media_path) {
    await removeImages(supabase, [work.media_path]);
  }
  return jsonData(toKarya(data));
}

// The row first: a file a work points at cannot be removed.
export async function DELETE(request: NextRequest, ctx: Context) {
  const owned = await ownWork(request, ctx);
  if (owned.denied) return owned.denied;
  const { supabase, work } = owned;
  if (work.status === "disetujui") return jsonError("status_tidak_sesuai");

  const { data, error } = await supabase
    .from("works")
    .delete()
    .eq("id", work.id)
    .select("media_path")
    .maybeSingle();
  if (error) return databaseError(error);
  if (!data) return jsonError("berubah");

  if (data.media_path) await removeImages(supabase, [data.media_path]);
  return jsonData({ id: work.id });
}
