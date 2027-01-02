// The time limit on Auth checks and the paths proxy.ts skips (T3.1.2c-auth).
import assert from "node:assert/strict";
import { test } from "node:test";
import { AuthRetryableFetchError } from "@supabase/supabase-js";
import { isSessionFreePath } from "../../lib/auth/roles.ts";
import { readClaims, readViewer, UNAVAILABLE } from "../../lib/auth/viewer.ts";

const never = () => new Promise(() => {});
const signedIn = async () => ({ data: { claims: { sub: "u1" } }, error: null });
const profile = async () => ({ data: { role: "super_admin" }, error: null });

const client = (getClaims, read = profile) => ({
  auth: { getClaims },
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: read }) }) }),
});

test("a signed-in visitor and a guest are read normally", async () => {
  assert.deepEqual(await readViewer(client(signedIn)), { userId: "u1", role: "super_admin" });
  assert.equal(await readViewer(client(async () => ({ data: null, error: null }))), null);
  const noProfile = async () => ({ data: null, error: null });
  assert.deepEqual(await readViewer(client(signedIn, noProfile)), { userId: "u1", role: null });
});

test("no answer within the limit is unavailable, never a role", async () => {
  for (const supabase of [client(never), client(signedIn, never)]) {
    const start = Date.now();
    assert.equal(await readViewer(supabase, 50), UNAVAILABLE);
    assert.ok(Date.now() - start < 1000);
  }
  assert.equal(await readClaims(client(never), 50), UNAVAILABLE);
});

test("a server error from Auth is unavailable, not a guest", async () => {
  const failing = async () => ({ data: null, error: new AuthRetryableFetchError("down", 503) });
  assert.equal(await readViewer(client(failing)), UNAVAILABLE);
  assert.equal(await readClaims(client(failing)), UNAVAILABLE);
});

test("a thrown error or a failed profile read is unavailable", async () => {
  const thrown = async () => {
    throw new Error("boom");
  };
  const broken = async () => ({ data: null, error: { message: "down" } });
  assert.equal(await readViewer(client(thrown)), UNAVAILABLE);
  assert.equal(await readViewer(client(signedIn, thrown)), UNAVAILABLE);
  assert.equal(await readViewer(client(signedIn, broken)), UNAVAILABLE);
});

const ID = "11000000-0000-4000-8000-000000000001";

test("exactly /kegiatan and /kegiatan/[id] skip the session check", () => {
  assert.equal(isSessionFreePath("/kegiatan"), true);
  assert.equal(isSessionFreePath(`/kegiatan/${ID}`), true);
});

test("/bem/kegiatan, /api/kegiatan, and every other path are not skipped", () => {
  for (const path of [
    "/bem/kegiatan",
    `/bem/kegiatan/${ID}`,
    "/api/kegiatan",
    `/api/kegiatan/${ID}`,
    "/api/me",
    "/api/admin/pengguna/x",
    "/admin/pengguna",
    "/admin/kegiatan",
    "/",
    "/karya/baru",
    "/karya/saya",
    `/karya/baru/${ID}`,
    "/bem/karya",
    "/api/karya",
    `/api/karya/${ID}`,
    "/aspirasi",
    "/konsultasi",
    "/masuk",
    "/daftar",
    "/auth/confirm",
    "/kegiatan/",
    "/kegiatan/baru",
    "/kegiatan/abc",
    `/kegiatan/${ID}/ubah`,
    `/kegiatan/${ID}x`,
    "/kegiatanx",
    "/Kegiatan",
    "//kegiatan",
    "/kegiatan%2F..%2Fbem",
  ]) {
    assert.equal(isSessionFreePath(path), false, path);
  }
});
