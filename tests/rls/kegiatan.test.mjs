// Calendar access (docs/UJI_RLS.md, R-10 to R-14). Rows are prefixed "[UJI]" and
// removed by the test that created them; supabase/tests/bersihkan_data_uji.sql
// removes leftovers. mahasiswaB is left out because ubah_role.test.mjs changes
// its role while tests run in parallel.
import assert from "node:assert/strict";
import { test } from "node:test";
import { accountClient, guestClient, skipReason } from "./helpers.mjs";

const r10Skip = skipReason("bem1");
const r11Skip = skipReason("bem1");
const r12Skip = skipReason("mahasiswaA", "ormawaA", "bem1");
const r13Skip = skipReason("bem1", "admin");
const r14Skip = skipReason("bem1");

for (const [id, reason] of [
  ["R-10", r10Skip],
  ["R-11", r11Skip],
  ["R-12", r12Skip],
  ["R-13", r13Skip],
  ["R-14", r14Skip],
]) {
  if (reason) console.log(`SKIPPED ${id}: ${reason}`);
}

// Every column the API may read; "*" is rejected because of dibuat_oleh.
const COLUMNS = "id, judul, deskripsi, event_start, event_end, lokasi, penyelenggara_id";
const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";

async function organizer(client) {
  const { data, error } = await client.from("ormawa").select("id, nama").eq("kode", "bem").single();
  assert.equal(error, null);
  return data;
}

async function draft(client, label) {
  return {
    judul: `[UJI] ${label}`,
    deskripsi: "",
    event_start: "2027-03-01T09:00:00+07:00",
    event_end: null,
    lokasi: "[UJI] Aula",
    penyelenggara_id: (await organizer(client)).id,
  };
}

async function create(client, row) {
  const { data, error } = await client.from("calendar_events").insert(row).select(COLUMNS).single();
  assert.equal(error, null);
  return data;
}

async function read(client, id) {
  const { data, error } = await client.from("calendar_events").select(COLUMNS).eq("id", id);
  assert.equal(error, null);
  return data;
}

async function remove(client, id) {
  const { error } = await client.from("calendar_events").delete().eq("id", id);
  assert.equal(error, null);
}

test("R-10 a guest reads events and the organizer name", { skip: r10Skip }, async () => {
  const officer = await accountClient("bem1");
  const bem = await organizer(officer.client);
  const event = await create(officer.client, await draft(officer.client, "R-10"));

  try {
    const guest = guestClient();
    const { data, error } = await guest
      .from("calendar_events")
      .select(`${COLUMNS}, ormawa(nama)`)
      .eq("id", event.id)
      .single();
    assert.equal(error, null);
    assert.equal(data.penyelenggara_id, bem.id);
    assert.equal(data.ormawa.nama, bem.nama);

    const creator = await guest.from("calendar_events").select("dibuat_oleh").eq("id", event.id);
    assert.equal(creator.error?.code, "42501");
  } finally {
    await remove(officer.client, event.id);
  }
});

test("R-11 a guest cannot write events", { skip: r11Skip }, async () => {
  const officer = await accountClient("bem1");
  const row = await draft(officer.client, "R-11");
  const event = await create(officer.client, row);

  try {
    const table = () => guestClient().from("calendar_events");
    assert.equal((await table().insert(row)).error?.code, "42501");
    assert.equal((await table().update({ judul: "[UJI] diubah" }).eq("id", event.id)).error?.code, "42501");
    assert.equal((await table().delete().eq("id", event.id)).error?.code, "42501");
    assert.deepEqual(await read(officer.client, event.id), [event]);
  } finally {
    await remove(officer.client, event.id);
  }
});

test("R-12 a student and an ormawa officer cannot write events", { skip: r12Skip }, async () => {
  const officer = await accountClient("bem1");
  const row = await draft(officer.client, "R-12");
  const event = await create(officer.client, row);

  try {
    for (const account of ["mahasiswaA", "ormawaA"]) {
      const { client } = await accountClient(account);
      assert.equal((await client.from("calendar_events").insert(row)).error?.code, "42501", account);

      // RLS hides the row from update and delete: no error, nothing touched.
      const updated = await client
        .from("calendar_events")
        .update({ judul: "[UJI] diubah" })
        .eq("id", event.id)
        .select("id");
      assert.equal(updated.error, null, account);
      assert.deepEqual(updated.data, [], account);

      const deleted = await client.from("calendar_events").delete().eq("id", event.id).select("id");
      assert.equal(deleted.error, null, account);
      assert.deepEqual(deleted.data, [], account);
    }
    assert.deepEqual(await read(officer.client, event.id), [event]);
  } finally {
    await remove(officer.client, event.id);
  }
});

test("R-13 BEM and super admin write events, but never dibuat_oleh", { skip: r13Skip }, async () => {
  for (const account of ["bem1", "admin"]) {
    const { client, userId } = await accountClient(account);
    const row = await draft(client, `R-13 ${account}`);
    const event = await create(client, row);

    try {
      for (const dibuat_oleh of [userId, UNKNOWN_ID, null]) {
        const inserted = await client.from("calendar_events").insert({ ...row, dibuat_oleh });
        assert.equal(inserted.error?.code, "42501", account);
        const changed = await client.from("calendar_events").update({ dibuat_oleh }).eq("id", event.id);
        assert.equal(changed.error?.code, "42501", account);
      }

      const updated = await client
        .from("calendar_events")
        .update({ judul: `[UJI] R-13 ${account} diubah` })
        .eq("id", event.id)
        .select("judul");
      assert.equal(updated.error, null);
      assert.equal(updated.data.length, 1);
    } finally {
      await remove(client, event.id);
    }
    assert.deepEqual(await read(client, event.id), []);
  }
});

test("R-14 invalid events are rejected by constraints", { skip: r14Skip }, async () => {
  const { client } = await accountClient("bem1");
  const row = await draft(client, "R-14");

  const cases = [
    ["end before start", { event_end: "2027-03-01T08:59:00+07:00" }, "23514"],
    ["empty title", { judul: "" }, "23514"],
    ["spaces-only title", { judul: "   " }, "23514"],
    ["tab and newline title", { judul: "\t\n " }, "23514"],
    ["empty location", { lokasi: "" }, "23514"],
    ["whitespace-only location", { lokasi: " \t\n" }, "23514"],
    ["no organizer", { penyelenggara_id: null }, "23502"],
    ["no start", { event_start: null }, "23502"],
    ["unknown organizer", { penyelenggara_id: UNKNOWN_ID }, "23503"],
  ];
  for (const [name, change, code] of cases) {
    const { data, error } = await client
      .from("calendar_events")
      .insert({ ...row, ...change })
      .select("id");
    // Remove the row first if a constraint is missing, then fail.
    for (const created of data ?? []) await remove(client, created.id);
    assert.equal(error?.code, code, name);
  }

  // Paired success: an end equal to the start is allowed.
  const event = await create(client, { ...row, event_end: row.event_start });
  try {
    // The same checks apply to updates.
    const blank = await client.from("calendar_events").update({ judul: " " }).eq("id", event.id);
    assert.equal(blank.error?.code, "23514");
  } finally {
    await remove(client, event.id);
  }
});
