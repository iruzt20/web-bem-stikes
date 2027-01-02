// Shrinks a photo in the browser before it is uploaded. It only saves bandwidth
// and room under the 2 MB limit: the server checks and cleans every file again.
// No runtime imports, so that the unit tests load this file directly.

export const SISI_MAKS = 1600;
// The limit of the server (MAX_IMAGE_BYTES) and of the bucket.
export const BYTE_MAKS = 2 * 1024 * 1024;
const MUTU_JPG = 0.85;

/** The size that fits SISI_MAKS at the same ratio; never larger than before. */
export function ukuranBaru(lebar: number, tinggi: number) {
  const skala = Math.min(1, SISI_MAKS / Math.max(lebar, tinggi));
  return {
    lebar: Math.max(1, Math.round(lebar * skala)),
    tinggi: Math.max(1, Math.round(tinggi * skala)),
  };
}

// By content, not by name, so that a PNG stays a PNG under any name.
async function jenisGambar(file: File) {
  const awal = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  if (awal[0] === 0x89 && awal[1] === 0x50 && awal[2] === 0x4e && awal[3] === 0x47) return "image/png";
  if (awal[0] === 0xff && awal[1] === 0xd8 && awal[2] === 0xff) return "image/jpeg";
  return null;
}

/**
 * The file to upload. A file already small enough, a file that is no PNG or
 * JPEG, a file the browser fails to shrink, and a file whose shrunk copy is not
 * smaller are returned as they are.
 */
export async function perkecil(file: File): Promise<File> {
  try {
    const type = await jenisGambar(file);
    if (!type) return file;
    // The photo's orientation is applied to the pixels; the canvas output has no
    // metadata.
    const gambar = await createImageBitmap(file, { imageOrientation: "from-image" });
    try {
      if (Math.max(gambar.width, gambar.height) <= SISI_MAKS && file.size <= BYTE_MAKS) return file;
      const { lebar, tinggi } = ukuranBaru(gambar.width, gambar.height);
      const kanvas = document.createElement("canvas");
      kanvas.width = lebar;
      kanvas.height = tinggi;
      const konteks = kanvas.getContext("2d");
      if (!konteks) return file;
      konteks.drawImage(gambar, 0, 0, lebar, tinggi);
      const blob = await new Promise<Blob | null>((selesai) => kanvas.toBlob(selesai, type, MUTU_JPG));
      // A canvas writes full colour, so an indexed PNG can grow when shrunk.
      if (blob?.type !== type || blob.size >= file.size) return file;
      return new File([blob], type === "image/png" ? "gambar.png" : "gambar.jpg", { type });
    } finally {
      gambar.close();
    }
  } catch {
    return file;
  }
}
