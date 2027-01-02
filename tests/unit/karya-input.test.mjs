import assert from "node:assert/strict";
import { test } from "node:test";
import { readMultipart } from "../../lib/api/baca-multipart.ts";
import { databaseError, rpcError } from "../../lib/api/responses.ts";
import { checkContent, parseKaryaPatch, parseNewKarya, parseReview } from "../../lib/karya/input.ts";

const CATEGORY = "11111111-1111-4111-8111-111111111111";
const body = { judul: " Judul ", deskripsi: "Isi", kontributor: "Nama", categoryId: CATEGORY };

function form(fields) {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) if (value !== undefined) data.append(name, value);
  return data;
}

test("a new work is trimmed and unknown fields are dropped", () => {
  const parsed = parseNewKarya(form({ ...body, media_path: "x/y/z.png", status: "disetujui" }));
  assert.deepEqual(parsed, {
    ok: true,
    value: { ...body, judul: "Judul", isiPuisi: null, file: null },
  });
});

test("each invalid field names its error", () => {
  for (const [change, code] of [
    [{ judul: "  " }, "judul_tidak_valid"],
    [{ judul: undefined }, "judul_tidak_valid"],
    [{ judul: "x".repeat(151) }, "judul_tidak_valid"],
    [{ deskripsi: "" }, "deskripsi_karya_tidak_valid"],
    [{ kontributor: "x".repeat(201) }, "kontributor_tidak_valid"],
    [{ categoryId: "puisi" }, "kategori_tidak_valid"],
    [{ isiPuisi: "x".repeat(5001) }, "isi_puisi_tidak_valid"],
    [{ file: "bukan file" }, "data_tidak_valid"],
  ]) {
    assert.deepEqual(parseNewKarya(form({ ...body, ...change })), { ok: false, code }, JSON.stringify(change));
  }
});

test("line ends count once, as in the database", () => {
  const poem = `${"x".repeat(2499)}\r\n${"x".repeat(2500)}`;
  const parsed = parseNewKarya(form({ ...body, isiPuisi: poem }));
  assert.equal(parsed.value.isiPuisi.length, 5000);
});

test("a patch needs a change, and not both a file and its removal", () => {
  assert.equal(parseKaryaPatch(form({})).code, "data_tidak_valid");
  assert.equal(parseKaryaPatch(form({ status: "disetujui" })).code, "data_tidak_valid");
  assert.equal(parseKaryaPatch(form({ hapusGambar: "true", file: new Blob(["x"]) })).code, "data_tidak_valid");
  assert.equal(parseKaryaPatch(form({ hapusGambar: "true" })).ok, true);
  assert.deepEqual(parseKaryaPatch(form({ isiPuisi: "" })).value, { file: null, hapusGambar: false, isiPuisi: null });
});

test("the category decides between a poem and an image", () => {
  assert.equal(checkContent("puisi", null, false), "isi_puisi_wajib");
  assert.equal(checkContent("puisi", "bait", false), null);
  assert.equal(checkContent("puisi", "bait", true), null);
  assert.equal(checkContent("gambar", null, false), "gambar_wajib");
  assert.equal(checkContent("gambar", "bait", true), "isi_puisi_tidak_boleh");
  assert.equal(checkContent("gambar", null, true), null);
});

test("a review keeps the time exactly as sent", () => {
  const updatedAt = "2027-01-01T01:28:26.693312+00:00";
  assert.deepEqual(parseReview({ status: "ditolak", updatedAt, alasan: " a " }).value, {
    status: "ditolak",
    updatedAt,
    alasan: "a",
  });
  assert.deepEqual(parseReview({ status: "disetujui", updatedAt, alasan: "x" }).value, {
    status: "disetujui",
    updatedAt,
  });
  assert.equal(parseReview({ status: "menunggu", updatedAt }).code, "status_tidak_valid");
  assert.equal(parseReview({ status: "ditolak", updatedAt: "kemarin" }).code, "data_tidak_valid");
  assert.equal(parseReview({ status: "ditolak", updatedAt, alasan: "x".repeat(1001) }).code, "alasan_tidak_valid");
  assert.equal(parseReview(null).code, "data_tidak_valid");
});

async function answer(response) {
  const { error } = await response.json();
  return [response.status, error.code];
}

test("trigger and constraint errors of works are told apart", async () => {
  for (const [message, status] of [
    ["batas_karya", 409],
    ["kategori_tidak_valid", 422],
    ["isi_puisi_wajib", 422],
    ["isi_puisi_tidak_boleh", 422],
    ["gambar_wajib", 422],
    ["file_tidak_valid", 422],
  ]) {
    assert.deepEqual(await answer(databaseError({ code: "P0001", message })), [status, message]);
  }
  const check = 'new row for relation "works" violates check constraint "works_deskripsi_check"';
  assert.deepEqual(await answer(databaseError({ code: "23514", message: check })), [422, "deskripsi_karya_tidak_valid"]);
  assert.deepEqual(await answer(databaseError({ code: "P0001", message: "rahasia" })), [500, "kesalahan_server"]);
  assert.deepEqual(await answer(databaseError({ code: "42501", message: "x" })), [403, "tidak_berwenang"]);
});

test("review errors are told apart from a plain refusal", async () => {
  for (const [message, status] of [
    ["karya_sendiri", 403],
    ["berubah", 409],
    ["status_tidak_sesuai", 409],
    ["alasan_wajib", 422],
    ["file_tidak_valid", 422],
    ["karya_tidak_ada", 404],
  ]) {
    assert.deepEqual(await answer(rpcError({ code: "P0001", message })), [status, message]);
  }
  assert.deepEqual(await answer(rpcError({ code: "42501", message: "tidak_berwenang" })), [403, "tidak_berwenang"]);
});

test("a multipart body over the limit is refused, with or without its length", async () => {
  const request = (headers) => {
    const data = new Request("http://local", { method: "POST", body: form({ judul: "x".repeat(2000) }) });
    return new Request("http://local", {
      method: "POST",
      headers: { "content-type": data.headers.get("content-type"), ...headers },
      body: data.body,
      duplex: "half",
    });
  };
  assert.equal((await readMultipart(request(), 5000)).form.get("judul").length, 2000);
  assert.equal((await readMultipart(request(), 1000)).code, "file_terlalu_besar");
  assert.equal((await readMultipart(request({ "content-length": "9999" }), 5000)).code, "file_terlalu_besar");
  const json = new Request("http://local", { method: "POST", body: "{}" });
  assert.equal((await readMultipart(json, 5000)).code, "data_tidak_valid");
});
