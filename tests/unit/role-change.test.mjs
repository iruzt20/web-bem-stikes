// Input checks of PATCH /api/admin/pengguna/[id]. Imports the .ts files
// directly, which needs Node 22.18 or newer (type stripping).
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseRoleChange } from "../../lib/admin/role-change.ts";
import { rpcError } from "../../lib/api/responses.ts";
import { isSameOrigin } from "../../lib/api/same-origin.ts";

const id = "00000000-0000-4000-8000-000000000001";

test("parseRoleChange accepts a known role and ignores unknown fields", () => {
  assert.deepEqual(parseRoleChange({ role: "pengurus_bem", extra: 1 }), { role: "pengurus_bem", ormawaId: null });
  assert.deepEqual(parseRoleChange({ role: "pengurus_ormawa", ormawaId: id }), { role: "pengurus_ormawa", ormawaId: id });
});

test("parseRoleChange rejects a bad shape", () => {
  for (const body of [null, "x", [], {}, { role: "admin" }, { role: "mahasiswa", ormawaId: "" }, { role: "mahasiswa", ormawaId: 1 }]) {
    assert.equal(parseRoleChange(body), null, JSON.stringify(body));
  }
});

test("isSameOrigin compares Origin with the request host", () => {
  const check = (headers) => isSameOrigin(new Headers(headers));
  assert.equal(check({ origin: "http://localhost:3000", host: "localhost:3000" }), true);
  assert.equal(check({ origin: "https://a.example", host: "internal", "x-forwarded-host": "a.example" }), true);
  assert.equal(check({ origin: "https://evil.example", host: "a.example" }), false);
  assert.equal(check({ origin: "null", host: "a.example" }), false);
  assert.equal(check({ host: "a.example" }), false);
});

test("rpcError maps database codes and hides unknown errors", async () => {
  const read = async (error) => {
    const response = rpcError(error);
    return [response.status, (await response.json()).error.code];
  };
  assert.deepEqual(await read({ code: "42501", message: "permission denied for function ubah_role" }), [403, "tidak_berwenang"]);
  assert.deepEqual(await read({ code: "P0001", message: "super_admin_terakhir" }), [409, "super_admin_terakhir"]);
  assert.deepEqual(await read({ code: "P0001", message: "ormawa_bem_tidak_valid" }), [422, "ormawa_bem_tidak_valid"]);
  assert.deepEqual(await read({ code: "XX000", message: "internal detail" }), [500, "kesalahan_server"]);
  assert.deepEqual(await read({ message: "toString" }), [500, "kesalahan_server"]);
});
