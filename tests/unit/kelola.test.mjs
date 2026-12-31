import assert from "node:assert/strict";
import { test } from "node:test";
import { jsonError } from "../../lib/api/responses.ts";
import { PESAN_GALAT, periksaForm } from "../../lib/kegiatan/input.ts";
import { halamanDari, jumlahHalaman, potongan } from "../../lib/kegiatan/kelola.ts";

const isi = {
  judul: " Rapat ",
  deskripsi: "",
  lokasi: "Aula",
  penyelenggaraId: "11000000-0000-4000-8000-000000000001",
  tanggalMulai: "2027-01-18",
  jamMulai: "13:30",
  tanggalSelesai: "",
  jamSelesai: "",
};
const galat = (ubah, rusak) => Object.keys(periksaForm({ ...isi, ...ubah }, rusak).galat ?? {});

test("the form's times are WIB, written with the offset", () => {
  const hasil = periksaForm({ ...isi, jamSelesai: "16:00" });
  assert.equal(hasil.ok, true);
  assert.equal(hasil.body.judul, "Rapat");
  assert.equal(hasil.body.eventStart, "2027-01-18T13:30:00+07:00");
  assert.equal(hasil.body.eventEnd, "2027-01-18T16:00:00+07:00");
});

test("every wrong field is named at once, in the input to fix", () => {
  assert.deepEqual(galat({ judul: " ", lokasi: "", penyelenggaraId: "", tanggalMulai: "" }), ["judul", "lokasi", "penyelenggaraId", "tanggalMulai"]);
  assert.deepEqual(galat({ jamMulai: "" }), ["jamMulai"]);
  assert.deepEqual(galat({ tanggalSelesai: "2027-01-19" }), ["jamSelesai"]);
  assert.deepEqual(galat({ jamSelesai: "10:00" }), ["jamSelesai"]);
});

test("a half-typed end is an error, not an event without an end", () => {
  assert.deepEqual(galat({}, new Set(["tanggalSelesai"])), ["tanggalSelesai"]);
});

test("the form uses the API's words", async () => {
  for (const [code, pesan] of Object.entries(PESAN_GALAT)) {
    assert.equal((await jsonError(code).json()).error.message, pesan, code);
  }
});

test("20 per page, upcoming first, then past", () => {
  assert.deepEqual(potongan(1, 25, 30), { depan: [0, 19], lewat: null });
  assert.deepEqual(potongan(2, 25, 30), { depan: [20, 24], lewat: [0, 14] });
  assert.deepEqual(potongan(3, 25, 30), { depan: null, lewat: [15, 34] });
  assert.deepEqual(potongan(1, 0, 3), { depan: null, lewat: [0, 19] });
  assert.deepEqual(potongan(1, 0, 0), { depan: null, lewat: null });
  assert.equal(jumlahHalaman(0), 1);
  assert.equal(jumlahHalaman(41), 3);
  assert.equal(halamanDari(19), 1);
  assert.equal(halamanDari(20), 2);
});
