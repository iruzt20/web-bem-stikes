// Open redirect guard for the "next" parameter. Imports the .ts file directly,
// which needs Node 22.18 or newer (type stripping).
import assert from "node:assert/strict";
import { test } from "node:test";
import { safeNextPath } from "../../lib/auth/next-path.ts";

// Not "/", so that a returned fallback cannot be mistaken for an accepted input.
const FALLBACK = "/fallback";

const safe = ["/", "/kegiatan?x=1#a"];

const unsafe = [
  "//evil.com",
  "/\\evil.com",
  "/\t/evil.com",
  "/..//evil.com",
  "/.//evil.com",
  "https://evil.com",
  "javascript:alert(1)",
  "",
  null,
  undefined,
  42,
  "/a b",
  "/a\nb",
  " /kegiatan",
];

for (const value of safe) {
  test(`keeps ${JSON.stringify(value)}`, () => {
    assert.equal(safeNextPath(value, FALLBACK), value);
  });
}

for (const value of unsafe) {
  test(`rejects ${JSON.stringify(value) ?? "undefined"}`, () => {
    assert.equal(safeNextPath(value, FALLBACK), FALLBACK);
  });
}

test("falls back to / by default", () => {
  assert.equal(safeNextPath("//evil.com"), "/");
});
