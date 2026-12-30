import assert from "node:assert/strict";
import { test } from "node:test";
import { assertLocalTarget } from "../api/target.mjs";

const TESTING = "https://hjevzpnifguewwqdupzt.supabase.co";

test("test:api accepts localhost with the testing project", () => {
  assert.equal(assertLocalTarget("http://localhost:3000/", TESTING), "http://localhost:3000");
  assert.equal(assertLocalTarget("http://127.0.0.1:3100", TESTING), "http://127.0.0.1:3100");
});

test("test:api refuses another server or another project", () => {
  for (const api of ["https://example.com", "http://localhost.example.com", "not a url"]) {
    assert.throws(() => assertLocalTarget(api, TESTING), /localhost/, api);
  }
  for (const supabase of ["https://abcdefgh.supabase.co", undefined]) {
    assert.throws(() => assertLocalTarget("http://localhost:3000", supabase), /testing/);
  }
});
