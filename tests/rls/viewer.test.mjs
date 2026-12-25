// The role lookup behind requireRole() and proxy.ts, with real sessions (T2.6,
// AC-03 display side). Changes nothing. mahasiswaB is left out because
// ubah_role.test.mjs changes its role while tests run in parallel.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readViewer } from "../../lib/auth/viewer.ts";
import { accountClient, guestClient, skipReason } from "./helpers.mjs";

test("T2.6 a guest has no viewer", { skip: skipReason() }, async () => {
  assert.equal(await readViewer(guestClient()), null);
});

for (const [account, role] of [
  ["mahasiswaA", "mahasiswa"],
  ["ormawaA", "pengurus_ormawa"],
  ["bem1", "pengurus_bem"],
  ["admin", "super_admin"],
]) {
  test(`T2.6 viewer role of ${account} is ${role}`, { skip: skipReason(account) }, async () => {
    const { client, userId } = await accountClient(account);
    // BEM and super admin can read every profile; the lookup must return their own.
    assert.deepEqual(await readViewer(client), { userId, role });
  });
}
