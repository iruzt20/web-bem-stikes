// Sign-up restrictions (docs/UJI_RLS.md, stage 2). Needs the Before User Created
// hook to be enabled in the dashboard (P5).
//
// R-02 creates a real account and sends a real confirmation email, so it only
// runs when TEST_R02_BASE_EMAIL is set for that one run (name+alias@gmail.com).
// Delete the created account in the dashboard afterwards.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import {
  accountClient,
  CAPTCHA_TOKEN,
  guestClient,
  skipReason,
  testVariable,
} from "./helpers.mjs";

const REJECTION =
  "Domain email ini tidak diizinkan untuk mendaftar. Gunakan email kampus atau Gmail.";

const r01Skip = skipReason("bem1");
const baseEmail = testVariable("TEST_R02_BASE_EMAIL");
const r02Skip = baseEmail
  ? skipReason("bem1")
  : "TEST_R02_BASE_EMAIL is not set (opt-in: sends a real email)";

for (const [id, reason] of [["R-01", r01Skip], ["R-02", r02Skip]]) {
  if (reason) console.log(`SKIPPED ${id}: ${reason}`);
}

test("R-01 sign-up with an unlisted domain is rejected", { skip: r01Skip }, async () => {
  const run = Date.now();
  // Unlisted, subdomain of a listed one, and look-alike. No mailbox exists for
  // any of them, even if the hook were missing.
  const emails = [
    `uji-r01-${run}@example.org`,
    `uji-r01-${run}@sub.gmail.com`,
    `uji-r01-${run}@gmail.com.example.com`,
  ];

  for (const email of emails) {
    const { data, error } = await guestClient().auth.signUp({
      email,
      password: `Uji!${randomUUID()}`,
      options: { captchaToken: CAPTCHA_TOKEN },
    });
    // The exact message proves the hook rejected it, not some other check.
    assert.equal(error?.message, REJECTION, email);
    assert.equal(error.status, 403, email);
    assert.equal(data.user, null, email);
  }

  // Every account gets a profile, so no profile means no account was created.
  const officer = await accountClient("bem1");
  const created = await officer.client.from("profiles").select("id").in("email", emails);
  assert.equal(created.error, null);
  assert.deepEqual(created.data, []);
});

test("R-02 sign-up with a listed domain gets role mahasiswa", { skip: r02Skip }, async () => {
  // A new alias per run, so an earlier account cannot make this pass.
  const [local, domain] = baseEmail.split("@");
  const email = `${local}-${Date.now()}@${domain}`;

  const { data, error } = await guestClient().auth.signUp({
    email,
    password: `Uji!${randomUUID()}`,
    options: {
      captchaToken: CAPTCHA_TOKEN,
      data: { role: "super_admin", nama_lengkap: "[UJI] R-02" },
    },
  });
  assert.equal(error, null);
  assert.ok(data.user?.identities?.length, "a new account must have been created");
  console.log(`R-02 created account ${data.user.id}; delete it in the dashboard.`);

  // The new account is unconfirmed, so a BEM officer reads its profile.
  const officer = await accountClient("bem1");
  const profile = await officer.client
    .from("profiles")
    .select("role, ormawa_id, nama_lengkap")
    .eq("id", data.user.id)
    .single();
  assert.equal(profile.error, null);
  assert.deepEqual(profile.data, {
    role: "mahasiswa",
    ormawa_id: null,
    nama_lengkap: "[UJI] R-02",
  });
});
