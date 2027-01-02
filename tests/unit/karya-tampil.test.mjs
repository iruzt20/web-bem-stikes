import assert from "node:assert/strict";
import { test } from "node:test";
import { cuplikan, jendelaCache, MASA_CACHE, MASA_URL, nomorHalaman } from "../../lib/karya/tampil.ts";

test("a cache window lasts 30 minutes, and a URL signed in it outlives it by 30", () => {
  const start = jendelaCache(Date.parse("2027-01-02T10:00:00Z"));
  assert.equal(jendelaCache(Date.parse("2027-01-02T10:29:59.999Z")), start);
  assert.equal(jendelaCache(Date.parse("2027-01-02T10:30:00Z")), start + 1);
  assert.equal(MASA_URL - MASA_CACHE, 30 * 60);
});

test("only a whole page number from 1 is read", () => {
  assert.equal(nomorHalaman("3"), 3);
  for (const value of [undefined, "", "0", "-1", "2.5", "1e3", "abc", "10000", ["2"]]) {
    assert.equal(nomorHalaman(value), 1, String(value));
  }
});

test("the excerpt keeps the first lines and marks a cut", () => {
  assert.equal(cuplikan("a\nb", 2), "a\nb");
  assert.equal(cuplikan("a\nb\n\nc", 3), "a\nb…");
});
