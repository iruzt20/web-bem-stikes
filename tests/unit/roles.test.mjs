// Menu items and proxy redirects per role (T2.6). Imports the .ts file
// directly, which needs Node 22.18 or newer (type stripping).
import assert from "node:assert/strict";
import { test } from "node:test";
import { BEM_ROLES, guardTarget, hasRole, menuFor, SUPER_ADMIN_ROLES } from "../../lib/auth/roles.ts";

const PUBLIC = ["/", "/kegiatan", "/karya", "/aspirasi"];
const menu = (role) => menuFor(role).map((item) => item.href);

test("menu shows only the links of the role", () => {
  assert.deepEqual(menu(null), PUBLIC);
  assert.deepEqual(menu("mahasiswa"), PUBLIC);
  assert.deepEqual(menu("pengurus_ormawa"), [...PUBLIC, "/konsultasi"]);
  assert.deepEqual(menu("pengurus_bem"), [...PUBLIC, "/konsultasi", "/bem/kegiatan"]);
  assert.deepEqual(menu("super_admin"), [...PUBLIC, "/konsultasi", "/bem/kegiatan", "/admin/pengguna"]);
});

test("a missing role has no access", () => {
  assert.equal(hasRole(null, BEM_ROLES), false);
  assert.equal(hasRole("pengurus_bem", SUPER_ADMIN_ROLES), false);
  assert.equal(hasRole("super_admin", SUPER_ADMIN_ROLES), true);
});

test("guests are sent to sign-in on /admin and /bem", () => {
  for (const path of ["/admin", "/admin/pengguna", "/bem", "/bem/karya"]) {
    assert.equal(guardTarget(path, null), "masuk", path);
  }
});

test("wrong roles are sent home from /bem, and see the page message on /admin", () => {
  for (const role of ["mahasiswa", "pengurus_ormawa", null]) {
    assert.equal(guardTarget("/bem/karya", { role }), "beranda", String(role));
    assert.equal(guardTarget("/admin/pengguna", { role }), null, String(role));
  }
  for (const role of ["pengurus_bem", "super_admin"]) {
    assert.equal(guardTarget("/bem", { role }), null, role);
  }
});

test("public and look-alike paths are never redirected", () => {
  for (const path of [...PUBLIC, "/konsultasi", "/masuk", "/bemper", "/administrasi", "/api/me"]) {
    assert.equal(guardTarget(path, null), null, path);
  }
});
