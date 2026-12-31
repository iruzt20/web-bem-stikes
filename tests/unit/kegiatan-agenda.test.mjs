// Rules of the agenda list (docs/design/specs/kegiatan.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { bulanAktif, geserBulan } from "../../lib/kegiatan/bulan.ts";
import { batasBerikutnya, berlangsungHariIni, bulanDenganTahunLain, sudahLewat, tanggalWib } from "../../lib/waktu.ts";

const wib = (value) => Date.parse(`${value}:00+07:00`);
const iso = (value) => `${value}:00+07:00`;

test("rule 1: without an end, past only after the start day ends in WIB", () => {
  const start = iso("2027-01-18T13:30");
  assert.equal(sudahLewat(start, null, wib("2027-01-18T23:59")), false);
  assert.equal(sudahLewat(start, null, wib("2027-01-19T00:00")), true);
  // 00:30 WIB is still the previous day in UTC.
  assert.equal(sudahLewat(iso("2027-01-19T00:30"), null, wib("2027-01-19T12:00")), false);
});

test("rule 1: with an end, past after that end time", () => {
  const start = iso("2027-01-18T13:30");
  const end = iso("2027-01-18T16:00");
  assert.equal(sudahLewat(start, end, wib("2027-01-18T16:00")), false);
  assert.equal(sudahLewat(start, end, wib("2027-01-18T16:01")), true);
});

test("rule 2: today on every day covered, also when it started earlier", () => {
  const start = iso("2027-01-20T08:00");
  const end = iso("2027-01-22T16:00");
  for (const day of ["20", "21", "22"]) {
    assert.equal(berlangsungHariIni(start, end, wib(`2027-01-${day}T23:00`)), true, day);
  }
  assert.equal(berlangsungHariIni(start, end, wib("2027-01-19T23:59")), false);
  assert.equal(berlangsungHariIni(start, end, wib("2027-01-23T00:00")), false);
  assert.equal(berlangsungHariIni(iso("2026-12-30T08:00"), iso("2027-01-02T10:00"), wib("2027-01-01T09:00")), true);
});

test("rule 2: an end at midnight does not cover that day", () => {
  const start = iso("2027-01-20T19:00");
  assert.equal(berlangsungHariIni(start, iso("2027-01-21T00:00"), wib("2027-01-21T08:00")), false);
  assert.equal(berlangsungHariIni(start, null, wib("2027-01-20T01:00")), true);
});

test("rule 3: the next event starts after the later of now and the shown month", () => {
  const now = wib("2027-01-15T10:00");
  assert.equal(Date.parse(batasBerikutnya("2027-03", now)), wib("2027-03-01T00:00"));
  assert.equal(Date.parse(batasBerikutnya("2027-01", now)), now);
  assert.equal(Date.parse(batasBerikutnya("2026-06", now)), now);
});

test("month: WIB date of now, ?bulan= and arrows", () => {
  // 00:30 WIB on 1 January is still 31 December in UTC.
  assert.equal(tanggalWib("2026-12-31T17:30:00Z"), "2027-01-01");
  assert.equal(bulanAktif("2027-03", "2027-01"), "2027-03");
  for (const value of [undefined, "", "2027-13", "2027-3", "1999-12", "abc", ["2027-03"]]) {
    assert.equal(bulanAktif(value, "2027-01"), "2027-01", String(value));
  }
  assert.equal(geserBulan("2027-01", -1), "2026-12");
  assert.equal(geserBulan("2026-12", 1), "2027-01");
  assert.equal(geserBulan("2027-05", 1), "2027-06");
});

test("next event: the month carries the year when it is not this year in WIB", () => {
  const now = wib("2026-12-31T10:00");
  assert.equal(bulanDenganTahunLain(iso("2027-01-18T13:30"), now), "Jan 2027");
  assert.equal(bulanDenganTahunLain(iso("2026-12-31T19:00"), now), "Des");
  // 00:30 WIB on 1 January is already next year, though still December in UTC.
  assert.equal(bulanDenganTahunLain("2026-12-31T17:30:00Z", now), "Jan 2027");
  assert.equal(bulanDenganTahunLain(iso("2027-01-18T13:30"), wib("2027-01-01T00:30")), "Jan");
});
