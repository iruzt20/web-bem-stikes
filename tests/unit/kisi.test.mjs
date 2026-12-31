import assert from "node:assert/strict";
import { test } from "node:test";
import { berlangsungHariIni, kisiBulan, tandaiHari, tanggalWib } from "../../lib/waktu.ts";

const agenda = (id, event_start, event_end = null) => ({ id, event_start, event_end });
const tandai = (bulan, ...daftar) => tandaiHari(kisiBulan(bulan).hari, daftar);

test("leading blanks count from Monday", () => {
  assert.equal(kisiBulan("2026-06").kosong, 0); // Monday
  assert.equal(kisiBulan("2026-12").kosong, 1); // Tuesday
  assert.equal(kisiBulan("2027-01").kosong, 4); // Friday
  assert.equal(kisiBulan("2026-11").kosong, 6); // Sunday
});

test("months of 28 to 31 days", () => {
  assert.equal(kisiBulan("2027-02").hari.length, 28);
  assert.equal(kisiBulan("2028-02").hari.length, 29);
  assert.equal(kisiBulan("2027-04").hari.length, 30);
  assert.equal(kisiBulan("2026-12").hari.length, 31);
  assert.equal(kisiBulan("2027-01").hari.at(-1), "2027-01-31");
});

test("an event across two months marks its days in each", () => {
  const a = agenda("a", "2026-12-30T08:00:00+07:00", "2027-01-02T16:00:00+07:00");
  assert.deepEqual([...tandai("2026-12", a).keys()], ["2026-12-30", "2026-12-31"]);
  assert.deepEqual([...tandai("2027-01", a).keys()], ["2027-01-01", "2027-01-02"]);
});

test("an end exactly at midnight does not mark that day", () => {
  const a = agenda("a", "2026-12-30T19:00:00+07:00", "2027-01-01T00:00:00+07:00");
  assert.deepEqual([...tandai("2026-12", a).keys()], ["2026-12-30", "2026-12-31"]);
  assert.equal(tandai("2027-01", a).size, 0);
});

test("00:30 WIB marks its WIB date, not the UTC one", () => {
  const a = agenda("a", "2026-12-31T17:30:00Z");
  assert.deepEqual([...tandai("2027-01", a).keys()], ["2027-01-01"]);
  assert.equal(tandai("2026-12", a).size, 0);
});

test("a day lists every event covering it, the first one first", () => {
  const tanda = tandai(
    "2027-01",
    agenda("a", "2027-01-17T08:00:00+07:00", "2027-01-18T16:00:00+07:00"),
    agenda("b", "2027-01-18T13:30:00+07:00"),
  );
  assert.deepEqual(tanda.get("2027-01-17"), ["a"]);
  assert.deepEqual(tanda.get("2027-01-18"), ["a", "b"]);
});

test("every day of a multi-day event carries its id, so all are marked when it is chosen", () => {
  const tanda = tandai(
    "2026-10",
    agenda("a", "2026-10-20T08:00:00+07:00", "2026-10-22T16:00:00+07:00"),
    agenda("b", "2026-10-21T19:00:00+07:00"),
  );
  const hari = [...tanda].filter(([, acara]) => acara.includes("a")).map(([tanggal]) => tanggal);
  assert.deepEqual(hari, ["2026-10-20", "2026-10-21", "2026-10-22"]);
});

test("today is the WIB date", () => {
  // 17:30 UTC on 31 December is already 1 January in WIB.
  const now = Date.parse("2026-12-31T17:30:00Z");
  assert.equal(tanggalWib(new Date(now).toISOString()), "2027-01-01");
  assert.equal(berlangsungHariIni("2027-01-01T08:00:00+07:00", null, now), true);
  assert.equal(berlangsungHariIni("2026-12-31T08:00:00+07:00", null, now), false);
});
