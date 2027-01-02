// Reads a multipart body with a hard size limit, so that an oversized upload is
// refused without being held in memory.

// A 2 MB image plus the text fields and the multipart overhead.
export const MAX_UPLOAD_BODY = 2.5 * 1024 * 1024;

type Result =
  | { ok: true; form: FormData }
  | { ok: false; code: "data_tidak_valid" | "file_terlalu_besar" };

export async function readMultipart(request: Request, limit = MAX_UPLOAD_BODY): Promise<Result> {
  const type = request.headers.get("content-type") ?? "";
  if (!type.toLowerCase().startsWith("multipart/form-data") || !request.body) {
    return { ok: false, code: "data_tidak_valid" };
  }
  // The declared length refuses early; the count below does not trust it.
  if (Number(request.headers.get("content-length")) > limit) {
    return { ok: false, code: "file_terlalu_besar" };
  }

  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = request.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      return { ok: false, code: "file_terlalu_besar" };
    }
    chunks.push(value);
  }

  const body = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    body.set(chunk, at);
    at += chunk.length;
  }
  try {
    const form = await new Response(body, { headers: { "content-type": type } }).formData();
    return { ok: true, form };
  } catch {
    return { ok: false, code: "data_tidak_valid" };
  }
}
