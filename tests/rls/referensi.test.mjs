// Write access to the reference tables ormawa and categories (T2.1 policies,
// AC-03; access matrix in docs/SYSTEM_DESIGN.md). Leaves no data: inserts reuse
// an existing unique key and updates write the current value back.
import assert from "node:assert/strict";
import { test } from "node:test";
import { accountClient, guestClient, skipReason } from "./helpers.mjs";

const TABLES = [
  { table: "ormawa", filter: { kode: "hima-keperawatan" } },
  { table: "categories", filter: { jenis: "karya", nama: "Puisi" } },
];

for (const { table, filter } of TABLES) {
  const skip = skipReason("mahasiswaA", "bem1", "admin");

  test(`T2.7 only the super admin can write ${table}`, { skip }, async () => {
    const admin = await accountClient("admin");
    const current = await admin.client.from(table).select("*").match(filter).single();
    assert.equal(current.error, null);
    const row = { ...filter, nama: current.data.nama };
    const update = (client) =>
      client.from(table).update({ aktif: current.data.aktif }).match(filter).select("id");

    const guest = guestClient();
    assert.equal((await guest.from(table).insert(row)).error?.code, "42501");
    assert.equal((await update(guest)).error?.code, "42501");

    for (const account of ["mahasiswaA", "bem1"]) {
      const { client } = await accountClient(account);
      assert.equal((await client.from(table).insert(row)).error?.code, "42501", account);
      // RLS hides the row from the update: no error, nothing changed.
      const denied = await update(client);
      assert.equal(denied.error, null, account);
      assert.deepEqual(denied.data, [], account);
    }

    // Paired success. The insert gets past the policy and stops at the unique
    // key, so no row is added.
    assert.equal((await admin.client.from(table).insert(row)).error?.code, "23505");
    const allowed = await update(admin.client);
    assert.equal(allowed.error, null);
    assert.equal(allowed.data.length, 1);
  });
}
