// HTTP tests of /api/kegiatan (AC-05, AC-06) and the month filter. Needs a
// running server: API_TEST_URL, default http://localhost:3000. Rows are prefixed
// "[UJI] API" and removed; one unused ormawa is deactivated and restored.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createServerClient } from "@supabase/ssr";
import { databaseError } from "../../lib/api/responses.ts";
import { filterBulan } from "../../lib/kegiatan/bulan.ts";
import { accountClient, CAPTCHA_TOKEN, guestClient, skipReason, testVariable } from "../rls/helpers.mjs";
import { assertLocalTarget } from "./target.mjs";

const ORIGIN = assertLocalTarget(
  process.env.API_TEST_URL ?? "http://localhost:3000",
  testVariable("NEXT_PUBLIC_SUPABASE_URL"),
);

const skip = skipReason("mahasiswaA", "ormawaA", "bem1", "admin");
if (skip) console.log(`SKIPPED test:api: ${skip}`);

const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";
const SPARE_ORMAWA = "ukk-resimenmahasiswa";
const PREFIX = "[UJI] API";

const cookies = {};
let bem; // organizer id

// The Cookie header of a signed-in browser.
async function signInCookie(prefix) {
  const jar = new Map();
  const client = createServerClient(
    testVariable("NEXT_PUBLIC_SUPABASE_URL"),
    testVariable("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
    {
      cookies: {
        getAll: () => [...jar].map(([name, value]) => ({ name, value })),
        setAll: (list) => list.forEach(({ name, value }) => jar.set(name, value)),
      },
    },
  );
  const { error } = await client.auth.signInWithPassword({
    email: testVariable(`${prefix}_EMAIL`),
    password: testVariable(`${prefix}_PASSWORD`),
    options: { captchaToken: CAPTCHA_TOKEN },
  });
  assert.equal(error, null, prefix);
  return [...jar].map(([name, value]) => `${name}=${value}`).join("; ");
}

async function api(method, path, { as, body, origin = ORIGIN, raw } = {}) {
  const headers = { "content-type": "application/json" };
  if (origin) headers.origin = origin;
  if (as) headers.cookie = cookies[as];
  const response = await fetch(`${ORIGIN}/api/kegiatan${path}`, {
    method,
    headers,
    body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
  });
  return { status: response.status, cache: response.headers.get("cache-control"), json: await response.json() };
}

const draft = (label, change = {}) => ({
  judul: `${PREFIX} ${label}`,
  deskripsi: "",
  eventStart: "2027-03-01T09:00:00+07:00",
  eventEnd: "2027-03-01T11:00:00+07:00",
  lokasi: "[UJI] Aula",
  penyelenggaraId: bem,
  ...change,
});

async function create(label, change, as = "bem1") {
  const { status, json } = await api("POST", "", { as, body: draft(label, change) });
  assert.equal(status, 200, JSON.stringify(json));
  return json;
}

async function ownRows() {
  const { client } = await accountClient("bem1");
  const { data, error } = await client
    .from("calendar_events")
    .select("id, judul, deskripsi, event_start, event_end, lokasi, penyelenggara_id")
    .like("judul", `${PREFIX}%`)
    .order("judul");
  assert.equal(error, null);
  return data;
}

async function removeOwnRows() {
  const { client } = await accountClient("bem1");
  const { error } = await client.from("calendar_events").delete().like("judul", `${PREFIX}%`);
  assert.equal(error, null);
}

async function setActive(aktif) {
  const { client } = await accountClient("admin");
  const { data, error } = await client.from("ormawa").update({ aktif }).eq("kode", SPARE_ORMAWA).select("id");
  assert.equal(error, null);
  assert.equal(data.length, 1);
  return data[0].id;
}

before(async () => {
  if (skip) return;
  for (const [name, prefix] of [
    ["mahasiswaA", "TEST_MAHASISWA_A"],
    ["ormawaA", "TEST_ORMAWA_A"],
    ["bem1", "TEST_BEM_1"],
    ["admin", "TEST_ADMIN"],
  ]) {
    cookies[name] = await signInCookie(prefix);
  }
  // The server must accept this testing session before anything is written.
  const me = await fetch(`${ORIGIN}/api/me`, { headers: { cookie: cookies.bem1 } });
  assert.equal((await me.json()).role, "pengurus_bem", "the server does not use the testing project");

  const { data, error } = await guestClient().from("ormawa").select("id").eq("kode", "bem").single();
  assert.equal(error, null);
  bem = data.id;
  await removeOwnRows();
});

after(async () => {
  if (skip) return;
  await removeOwnRows();
  assert.deepEqual(await ownRows(), []);
});

test("A-01 a guest gets 401 on every write", { skip }, async () => {
  const event = await create("A-01");
  const before = await ownRows();
  for (const [method, path] of [["POST", ""], ["PATCH", `/${event.id}`], ["DELETE", `/${event.id}`]]) {
    const { status, json } = await api(method, path, { body: method === "DELETE" ? undefined : draft("A-01 tamu") });
    assert.equal(status, 401, method);
    assert.equal(json.error.code, "belum_masuk");
  }
  assert.deepEqual(await ownRows(), before);
});

test("A-02 a student and an ormawa officer get 403 on every write", { skip }, async () => {
  const event = await create("A-02");
  const before = await ownRows();
  for (const as of ["mahasiswaA", "ormawaA"]) {
    for (const [method, path] of [["POST", ""], ["PATCH", `/${event.id}`], ["DELETE", `/${event.id}`]]) {
      const { status, json } = await api(method, path, {
        as,
        body: method === "DELETE" ? undefined : draft("A-02 ditolak"),
      });
      assert.equal(status, 403, `${as} ${method}`);
      assert.equal(json.error.code, "tidak_berwenang");
    }
  }
  assert.deepEqual(await ownRows(), before);
});

test("A-03 a foreign or missing Origin gets 403, even for BEM", { skip }, async () => {
  const event = await create("A-03");
  const before = await ownRows();
  for (const origin of ["https://example.com", null]) {
    for (const [method, path] of [["POST", ""], ["PATCH", `/${event.id}`], ["DELETE", `/${event.id}`]]) {
      const { status, json } = await api(method, path, {
        as: "bem1",
        origin,
        body: method === "DELETE" ? undefined : draft("A-03 ditolak"),
      });
      assert.equal(status, 403, `${origin} ${method}`);
      assert.equal(json.error.code, "asal_tidak_valid");
    }
  }
  assert.deepEqual(await ownRows(), before);
});

test("A-04 BEM and super admin add, change, and delete; unknown fields are ignored", { skip }, async () => {
  for (const as of ["bem1", "admin"]) {
    const extra = { id: UNKNOWN_ID, dibuat_oleh: UNKNOWN_ID, created_at: "2000-01-01T00:00:00Z" };
    const created = await api("POST", "", { as, body: { ...draft(`A-04 ${as}`), ...extra } });
    assert.equal(created.status, 200, JSON.stringify(created.json));
    assert.equal(created.cache, "private, no-store");
    assert.notEqual(created.json.id, UNKNOWN_ID);
    assert.equal(Date.parse(created.json.eventStart), Date.parse("2027-03-01T09:00:00+07:00"));
    assert.equal(created.json.dibuat_oleh, undefined);

    const path = `/${created.json.id}`;
    const changed = await api("PATCH", path, { as, body: { judul: `${PREFIX} A-04 ${as} diubah`, ...extra } });
    assert.equal(changed.status, 200, JSON.stringify(changed.json));
    assert.deepEqual(changed.json, { ...created.json, judul: `${PREFIX} A-04 ${as} diubah` });

    const deleted = await api("DELETE", path, { as });
    assert.equal(deleted.status, 200);
    assert.deepEqual(deleted.json, { id: created.json.id });
    assert.equal((await ownRows()).some((row) => row.id === created.json.id), false);
  }
});

test("A-05 invalid input gets 422 with the field, and nothing is stored", { skip }, async () => {
  const before = await ownRows();
  const cases = [
    [{ judul: "" }, "judul"],
    [{ judul: "   " }, "judul"],
    [{ judul: `${PREFIX} ${"x".repeat(150)}` }, "judul"],
    [{ deskripsi: "x".repeat(2001) }, "deskripsi"],
    [{ eventStart: "" }, "eventStart"],
    [{ eventStart: "2027-03-01T09:00:00" }, "eventStart"],
    [{ eventEnd: "2027-03-01T08:59:00+07:00" }, "eventEnd"],
    [{ lokasi: " \t\n" }, "lokasi"],
    [{ penyelenggaraId: null }, "penyelenggaraId"],
    [{ penyelenggaraId: UNKNOWN_ID }, "penyelenggaraId"],
  ];
  for (const [change, field] of cases) {
    const { status, json } = await api("POST", "", { as: "bem1", body: draft("A-05", change) });
    assert.equal(status, 422, JSON.stringify(change));
    assert.equal(json.error.field, field, JSON.stringify(change));
  }
  const broken = await api("POST", "", { as: "bem1", raw: "{" });
  assert.equal(broken.status, 422);
  assert.equal(broken.json.error.code, "data_tidak_valid");
  assert.deepEqual(await ownRows(), before);
});

test("A-06 a patch with one time is checked against the stored one", { skip }, async () => {
  const event = await create("A-06"); // 09:00 to 11:00
  const path = `/${event.id}`;
  const patch = (body) => api("PATCH", path, { as: "bem1", body });
  const before = await ownRows();

  for (const body of [
    { eventEnd: "2027-03-01T08:00:00+07:00" },
    { eventStart: "2027-03-01T12:00:00+07:00" },
    {},
  ]) {
    assert.equal((await patch(body)).status, 422, JSON.stringify(body));
  }
  assert.deepEqual(await ownRows(), before);

  const later = await patch({ eventEnd: "2027-03-01T13:00:00+07:00" });
  assert.equal(later.status, 200);
  assert.equal(later.json.eventStart, event.eventStart);
  const cleared = await patch({ eventEnd: null });
  assert.equal(cleared.json.eventEnd, null);
  // Without an end, any start is in order.
  assert.equal((await patch({ eventStart: "2027-03-01T12:00:00+07:00" })).status, 200);
});

test("A-07 only an active organizer is accepted; the current one may stay inactive", { skip }, async () => {
  const spare = await setActive(true);
  const kept = await create("A-07 tetap", { penyelenggaraId: spare });
  const other = await create("A-07 lain");
  try {
    await setActive(false);

    const added = await api("POST", "", { as: "bem1", body: draft("A-07 baru", { penyelenggaraId: spare }) });
    assert.equal(added.status, 422);
    assert.equal(added.json.error.code, "penyelenggara_tidak_valid");

    const same = await api("PATCH", `/${kept.id}`, {
      as: "bem1",
      body: { lokasi: "[UJI] Ruang Rapat", penyelenggaraId: spare },
    });
    assert.equal(same.status, 200, JSON.stringify(same.json));
    assert.equal(same.json.penyelenggaraId, spare);

    const moved = await api("PATCH", `/${other.id}`, { as: "bem1", body: { penyelenggaraId: spare } });
    assert.equal(moved.status, 422);
    assert.equal(moved.json.error.code, "penyelenggara_tidak_valid");
  } finally {
    await setActive(true);
  }
});

test("A-08 an unknown or malformed id gets 404", { skip }, async () => {
  for (const id of [UNKNOWN_ID, "bukan-uuid"]) {
    for (const method of ["PATCH", "DELETE"]) {
      const { status, json } = await api(method, `/${id}`, {
        as: "bem1",
        body: method === "PATCH" ? { judul: `${PREFIX} A-08` } : undefined,
      });
      assert.equal(status, 404, `${method} ${id}`);
      assert.equal(json.error.code, "tidak_ditemukan");
    }
  }
});

test("A-09 real constraint errors of the database map to their field", { skip }, async () => {
  const { client } = await accountClient("bem1");
  const row = {
    judul: `${PREFIX} A-09`,
    event_start: "2027-03-01T09:00:00+07:00",
    lokasi: "[UJI] Aula",
    penyelenggara_id: bem,
  };
  for (const [change, field] of [
    [{ judul: " " }, "judul"],
    [{ deskripsi: "x".repeat(2001) }, "deskripsi"],
    [{ lokasi: "" }, "lokasi"],
    [{ lokasi: null }, "lokasi"],
    [{ event_start: null }, "eventStart"],
    [{ event_end: "2027-03-01T08:00:00+07:00" }, "eventEnd"],
    [{ penyelenggara_id: UNKNOWN_ID }, "penyelenggaraId"],
  ]) {
    const { error } = await client.from("calendar_events").insert({ ...row, ...change });
    const response = databaseError(error);
    assert.equal(response.status, 422, JSON.stringify(change));
    assert.equal((await response.json()).error.field, field, JSON.stringify(change));
  }
});

test("A-10 a month holds every event that touches it, by WIB", { skip }, async () => {
  const events = {
    lintasBulan: ["2027-04-29T08:00:00+07:00", "2027-05-02T16:00:00+07:00"],
    selesaiTengahMalam: ["2027-04-30T20:00:00+07:00", "2027-05-01T00:00:00+07:00"],
    akhirAprilTanpaSelesai: ["2027-04-30T23:59:00+07:00", null],
    awalMei: ["2027-05-01T00:00:00+07:00", null],
    akhirMei: ["2027-05-31T23:59:00+07:00", null],
    awalJuni: ["2027-06-01T00:00:00+07:00", null],
  };
  for (const [name, [eventStart, eventEnd]] of Object.entries(events)) {
    await create(`A-10 ${name}`, { eventStart, eventEnd });
  }

  const month = async (bulan) => {
    const { sebelum, atau } = filterBulan(bulan);
    const { data, error } = await guestClient()
      .from("calendar_events")
      .select("judul")
      .like("judul", `${PREFIX} A-10%`)
      .lt("event_start", sebelum)
      .or(atau)
      .order("event_start");
    assert.equal(error, null);
    return data.map((row) => row.judul.split(" ").at(-1));
  };

  assert.deepEqual(await month("2027-05"), ["lintasBulan", "awalMei", "akhirMei"]);
  assert.deepEqual(await month("2027-04"), ["lintasBulan", "selesaiTengahMalam", "akhirAprilTanpaSelesai"]);
});
