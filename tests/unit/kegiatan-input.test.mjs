import assert from "node:assert/strict";
import { test } from "node:test";
import { databaseError } from "../../lib/api/responses.ts";
import { filterBulan } from "../../lib/kegiatan/bulan.ts";
import { dariFormWib, parseEventPatch, parseNewEvent } from "../../lib/kegiatan/input.ts";

const ORGANIZER = "11111111-1111-4111-8111-111111111111";
const body = {
  judul: "  Rapat  ",
  eventStart: "2027-03-01T09:00:00+07:00",
  lokasi: "Aula",
  penyelenggaraId: ORGANIZER,
};

test("a new event is trimmed, gets defaults, and drops unknown fields", () => {
  const parsed = parseNewEvent({ ...body, dibuat_oleh: ORGANIZER, id: ORGANIZER });
  assert.deepEqual(parsed, {
    ok: true,
    value: { ...body, judul: "Rapat", deskripsi: "", eventEnd: null },
  });
});

test("each invalid field names its error", () => {
  const cases = [
    [{ judul: " \t\n" }, "judul_tidak_valid"],
    [{ judul: "x".repeat(151) }, "judul_tidak_valid"],
    [{ deskripsi: "x".repeat(2001) }, "deskripsi_tidak_valid"],
    [{ deskripsi: 5 }, "deskripsi_tidak_valid"],
    [{ lokasi: "" }, "lokasi_tidak_valid"],
    [{ eventStart: undefined }, "mulai_tidak_valid"],
    [{ eventStart: "2027-03-01T09:00:00" }, "mulai_tidak_valid"],
    [{ eventStart: "2027-02-30T09:00:00+07:00" }, "mulai_tidak_valid"],
    [{ eventEnd: "besok" }, "selesai_tidak_valid"],
    [{ eventEnd: "2027-03-01T01:59:00Z" }, "selesai_sebelum_mulai"],
    [{ penyelenggaraId: "bem" }, "penyelenggara_tidak_valid"],
  ];
  for (const [change, code] of cases) {
    assert.deepEqual(parseNewEvent({ ...body, ...change }), { ok: false, code }, JSON.stringify(change));
  }
  for (const value of [null, [], "x"]) {
    assert.equal(parseNewEvent(value).code, "data_tidak_valid");
  }
});

test("150 characters outside the BMP are still 150 characters", () => {
  assert.equal(parseNewEvent({ ...body, judul: "😀".repeat(150) }).ok, true);
});

test("a patch reads only the fields sent", () => {
  assert.deepEqual(parseEventPatch({ eventEnd: null }), { ok: true, value: { eventEnd: null } });
  assert.deepEqual(parseEventPatch({ deskripsi: "" }), { ok: true, value: { deskripsi: "" } });
  assert.equal(parseEventPatch({}).code, "data_tidak_valid");
  assert.equal(parseEventPatch({ dibuat_oleh: ORGANIZER }).code, "data_tidak_valid");
  assert.equal(parseEventPatch({ judul: null }).code, "judul_tidak_valid");
});

const form = { tanggalMulai: "2027-03-01", jamMulai: "00:30", tanggalSelesai: "", jamSelesai: "" };

test("form date and time are WIB whatever the device time zone", () => {
  const before = process.env.TZ;
  try {
    for (const zone of ["UTC", "Asia/Jayapura", "America/Los_Angeles", "Pacific/Kiritimati"]) {
      process.env.TZ = zone;
      const parsed = dariFormWib(form);
      assert.deepEqual(parsed.value, { eventStart: "2027-03-01T00:30:00+07:00", eventEnd: null }, zone);
      assert.equal(new Date(parsed.value.eventStart).toISOString(), "2027-02-28T17:30:00.000Z", zone);
    }
  } finally {
    if (before === undefined) delete process.env.TZ;
    else process.env.TZ = before;
  }
});

test("an end time without a date is on the start date; a date without a time is rejected", () => {
  assert.equal(dariFormWib({ ...form, jamSelesai: "02:00" }).value.eventEnd, "2027-03-01T02:00:00+07:00");
  assert.equal(dariFormWib({ ...form, tanggalSelesai: "2027-03-02" }).code, "selesai_tidak_valid");
  assert.equal(dariFormWib({ ...form, jamSelesai: "00:00" }).code, "selesai_sebelum_mulai");
  assert.equal(dariFormWib({ ...form, jamMulai: "" }).code, "mulai_tidak_valid");
});

test("the month filter uses WIB boundaries, also across a year", () => {
  assert.deepEqual(filterBulan("2027-12"), {
    sebelum: "2028-01-01T00:00:00+07:00",
    atau: "event_start.gte.2027-12-01T00:00:00+07:00,event_end.gt.2027-12-01T00:00:00+07:00",
  });
});

test("database errors become a 422 for the field, without the database text", async () => {
  const cases = [
    ["23514", 'violates check constraint "calendar_events_judul_check"', 422, "judul"],
    ["23514", 'violates check constraint "calendar_events_waktu_check"', 422, "eventEnd"],
    ["23502", 'null value in column "lokasi" of relation "calendar_events" violates not-null constraint', 422, "lokasi"],
    ["23503", 'violates foreign key constraint "calendar_events_penyelenggara_id_fkey"', 422, "penyelenggaraId"],
    ["23505", 'duplicate key value violates unique constraint "x"', 422, undefined],
    ["22P05", "unsupported Unicode escape sequence", 422, undefined],
    ["42501", "permission denied for table calendar_events", 403, undefined],
    ["XX000", "secret internal detail", 500, undefined],
  ];
  for (const [code, message, status, field] of cases) {
    const response = databaseError({ code, message });
    const { error } = await response.json();
    assert.equal(response.status, status, message);
    assert.equal(error.field, field, message);
    assert.equal(error.message.includes("constraint"), false);
    assert.equal(error.message.includes("secret"), false);
  }
});
