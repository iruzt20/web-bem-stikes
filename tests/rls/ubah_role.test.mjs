// Role changes (docs/UJI_RLS.md, R-03 to R-07).
// Only mahasiswaB is ever changed, and it is put back to mahasiswa afterwards.
import assert from "node:assert/strict";
import { test } from "node:test";
import { accountClient, guestClient, skipReason } from "./helpers.mjs";

const r03Skip = skipReason("mahasiswaA");
const r04Skip = skipReason("mahasiswaA", "mahasiswaB", "bem1", "admin");
const r05Skip = skipReason("mahasiswaB", "admin");
const r06Skip = skipReason("mahasiswaB", "admin");
const r07Skip = skipReason("admin");

for (const [id, reason] of [
  ["R-03", r03Skip],
  ["R-04", r04Skip],
  ["R-05", r05Skip],
  ["R-06", r06Skip],
  ["R-07", r07Skip],
]) {
  if (reason) console.log(`SKIPPED ${id}: ${reason}`);
}

async function ownProfile({ client, userId }) {
  const { data, error } = await client
    .from("profiles")
    .select("role, ormawa_id, nama_lengkap")
    .eq("id", userId)
    .single();
  assert.equal(error, null);
  return data;
}

// Seed codes from the T2.1 migration. "bem" is the event organizer row, which
// no account may be assigned to.
const ORMAWA_CODE = "hima-keperawatan";
const BEM_CODE = "bem";

async function ormawaIdByCode(client, code) {
  const { data, error } = await client
    .from("ormawa")
    .select("id")
    .eq("kode", code)
    .eq("aktif", true)
    .single();
  assert.equal(error, null);
  return data.id;
}

test("R-03 student cannot change own role or ormawa", { skip: r03Skip }, async () => {
  const student = await accountClient("mahasiswaA");
  const before = await ownProfile(student);
  const ormawaId = await ormawaIdByCode(student.client, ORMAWA_CODE);

  for (const change of [{ role: "super_admin" }, { ormawa_id: ormawaId }]) {
    const denied = await student.client.from("profiles").update(change).eq("id", student.userId);
    assert.equal(denied.error?.code, "42501");
  }

  // Paired success: the same row accepts the one column a client may write.
  const allowed = await student.client
    .from("profiles")
    .update({ nama_lengkap: before.nama_lengkap })
    .eq("id", student.userId)
    .select("id");
  assert.equal(allowed.error, null);
  assert.equal(allowed.data.length, 1);

  assert.deepEqual(await ownProfile(student), before);
});

test("R-04 only the super admin can call ubah_role", { skip: r04Skip }, async () => {
  const student = await accountClient("mahasiswaA");
  const target = await accountClient("mahasiswaB");
  const officer = await accountClient("bem1");
  const admin = await accountClient("admin");

  for (const caller of [student, officer]) {
    for (const userId of [caller.userId, target.userId]) {
      const denied = await caller.client.rpc("ubah_role", { p_user_id: userId, p_role: "super_admin" });
      assert.equal(denied.error?.code, "42501");
      assert.equal(denied.error.message, "tidak_berwenang");
    }
  }

  const guest = await guestClient().rpc("ubah_role", { p_user_id: target.userId, p_role: "super_admin" });
  assert.equal(guest.error?.code, "42501");

  assert.equal((await ownProfile(target)).role, "mahasiswa");

  // Paired success: the same call works for the super admin (role unchanged).
  const allowed = await admin.client.rpc("ubah_role", { p_user_id: target.userId, p_role: "mahasiswa" });
  assert.equal(allowed.error, null);
});

test("R-05 ubah_role rejects a wrong role and ormawa combination", { skip: r05Skip }, async () => {
  const target = await accountClient("mahasiswaB");
  const admin = await accountClient("admin");
  const ormawaId = await ormawaIdByCode(admin.client, ORMAWA_CODE);
  const bemId = await ormawaIdByCode(admin.client, BEM_CODE);
  const unknownId = "00000000-0000-4000-8000-000000000000";
  const before = await ownProfile(target);
  assert.equal(before.role, "mahasiswa");
  assert.equal(before.ormawa_id, null);

  const cases = [
    [{ p_role: "pengurus_ormawa" }, "ormawa_wajib"],
    [{ p_role: "pengurus_ormawa", p_ormawa_id: unknownId }, "ormawa_tidak_ada"],
    [{ p_role: "pengurus_ormawa", p_ormawa_id: bemId }, "ormawa_bem_tidak_valid"],
    [{ p_role: "pengurus_bem", p_ormawa_id: ormawaId }, "ormawa_tidak_boleh"],
    [{ p_role: "admin" }, "role_tidak_valid"],
    [{ p_role: "mahasiswa", p_user_id: unknownId }, "pengguna_tidak_ada"],
  ];
  for (const [args, code] of cases) {
    const denied = await admin.client.rpc("ubah_role", { p_user_id: target.userId, ...args });
    assert.equal(denied.error?.message, code);
  }

  assert.deepEqual(await ownProfile(target), before);
});

test("R-06 a valid ubah_role applies immediately", { skip: r06Skip }, async () => {
  const target = await accountClient("mahasiswaB");
  const admin = await accountClient("admin");
  const ormawaId = await ormawaIdByCode(admin.client, ORMAWA_CODE);
  const change = (args) => admin.client.rpc("ubah_role", { p_user_id: target.userId, ...args });

  try {
    assert.equal((await change({ p_role: "pengurus_ormawa", p_ormawa_id: ormawaId })).error, null);
    const asOrmawa = await ownProfile(target);
    assert.equal(asOrmawa.role, "pengurus_ormawa");
    assert.equal(asOrmawa.ormawa_id, ormawaId);

    assert.equal((await change({ p_role: "pengurus_bem" })).error, null);
    // Same session, no new sign-in: the BEM read policy already applies.
    const visible = await target.client.from("profiles").select("id");
    assert.equal(visible.error, null);
    assert.ok(visible.data.length > 1);
    assert.equal((await ownProfile(target)).ormawa_id, null);
  } finally {
    assert.equal((await change({ p_role: "mahasiswa" })).error, null);
  }

  const restored = await target.client.from("profiles").select("id");
  assert.deepEqual(restored.data.map((row) => row.id), [target.userId]);
});

// Safe only while the test admin is the sole super admin: with another one the
// demotion would really happen. That situation is covered by cek_t25.sql.
test("R-07 the last super admin cannot be demoted", { skip: r07Skip }, async (t) => {
  const admin = await accountClient("admin");
  const admins = await admin.client.from("profiles").select("id").eq("role", "super_admin");
  assert.equal(admins.error, null);
  if (admins.data.length !== 1) {
    t.skip(`${admins.data.length} super admins exist; run supabase/tests/cek_t25.sql instead`);
    return;
  }

  const denied = await admin.client.rpc("ubah_role", { p_user_id: admin.userId, p_role: "mahasiswa" });
  assert.equal(denied.error?.message, "super_admin_terakhir");
  assert.equal((await ownProfile(admin)).role, "super_admin");

  // Paired success: keeping the role on the same row is allowed.
  const allowed = await admin.client.rpc("ubah_role", { p_user_id: admin.userId, p_role: "super_admin" });
  assert.equal(allowed.error, null);
});
