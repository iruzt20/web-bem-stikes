// Accounts and profiles (docs/UJI_RLS.md, stage 2).
import assert from "node:assert/strict";
import { test } from "node:test";
import { accountClient, guestClient, skipReason } from "./helpers.mjs";

const r08Skip = skipReason("mahasiswaA", "bem1");
// R-09 also needs BEM 1: a denial only counts when an authorized read succeeds.
const r09Skip = skipReason("bem1");

for (const [id, reason] of [["R-08", r08Skip], ["R-09", r09Skip]]) {
  if (reason) console.log(`SKIPPED ${id}: ${reason}`);
}

test("R-08 student sees only own profile, BEM officer sees all", { skip: r08Skip }, async () => {
  const student = await accountClient("mahasiswaA");
  const officer = await accountClient("bem1");

  const own = await student.client.from("profiles").select("id, role");
  assert.equal(own.error, null);
  assert.deepEqual(own.data.map((row) => row.id), [student.userId]);
  assert.equal(own.data[0].role, "mahasiswa");

  const all = await officer.client.from("profiles").select("id");
  assert.equal(all.error, null);
  const ids = all.data.map((row) => row.id);
  assert.ok(ids.includes(student.userId), "officer must see the student's profile");
  assert.ok(ids.includes(officer.userId), "officer must see own profile");
});

test("R-09 guest cannot read profiles", { skip: r09Skip }, async () => {
  const officer = await accountClient("bem1");
  const allowed = await officer.client.from("profiles").select("id");
  assert.equal(allowed.error, null);
  assert.ok(allowed.data.length > 0);

  const denied = await guestClient().from("profiles").select("id");
  assert.equal(denied.error?.code, "42501");
});
