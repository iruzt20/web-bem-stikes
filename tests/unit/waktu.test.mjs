import assert from "node:assert/strict";
import { test } from "node:test";
import { barisWaktu, rentangWaktu, tanggalWib } from "../../lib/waktu.ts";

test("00:30 WIB keeps its WIB date although the UTC date is earlier", () => {
  assert.equal(tanggalWib("2026-10-11T17:30:00+00:00"), "2026-10-12");
  assert.equal(rentangWaktu("2026-10-11T17:30:00+00:00", null), "00:30 WIB");
});

test("an event without an end shows only its start", () => {
  assert.equal(rentangWaktu("2026-10-04T08:00:00+07:00", null), "08:00 WIB");
  assert.equal(rentangWaktu("2026-10-04T08:00:00+07:00", "2026-10-04T01:00:00Z"), "08:00 WIB");
});

test("an end on the same WIB day shows a time range", () => {
  // 01:00 and 08:00 WIB fall on two different UTC dates.
  assert.equal(
    rentangWaktu("2026-10-03T18:00:00Z", "2026-10-04T01:00:00Z"),
    "01:00 - 08:00 WIB",
  );
});

test("an event spanning days shows both dates", () => {
  assert.equal(
    rentangWaktu("2026-10-20T08:00:00+07:00", "2026-10-22T16:00:00+07:00"),
    "20 Okt 2026 08:00 - 22 Okt 2026 16:00 WIB",
  );
});

test("a range over several days is two lines, one per end", () => {
  assert.deepEqual(barisWaktu("2026-10-20T08:00:00+07:00", "2026-10-22T16:00:00+07:00"), [
    "20 Okt 2026 08:00 -",
    "22 Okt 2026 16:00 WIB",
  ]);
  assert.deepEqual(barisWaktu("2026-10-20T08:00:00+07:00", null), ["08:00 WIB"]);
});
