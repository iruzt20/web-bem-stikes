// Works and the bucket karya (docs/UJI_RLS.md, R-20 to R-29). The tests run in
// order and share state.
//
// Quota: a default run adds at most one work per account, because the 24-hour
// ledger cannot be cleared from here. The quota cases (R-22) fill accounts up and
// run only with TEST_KARYA_QUOTA=1. To reset the ledger, a human runs
// supabase/tests/bersihkan_data_uji.sql.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { accountClient, guestClient, skipReason, testVariable } from "./helpers.mjs";

const ACCOUNTS = ["mahasiswaA", "mahasiswaB", "ormawaA", "ormawaB", "bem1", "bem2", "admin"];
const skip = skipReason(...ACCOUNTS);
const quotaSkip = skip || (testVariable("TEST_KARYA_QUOTA") === "1" ? false : "set TEST_KARYA_QUOTA=1");

// 1 x 1 pixel.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);
const COLUMNS = "id,judul,status,pengunggah_id,media_path,updated_at,alasan_penolakan";

const guest = skip ? null : guestClient();
const as = {};
const category = {};
const work = {};

const bucket = (client) => client.storage.from("karya");
const filePath = (userId, workId, ext = "png") => `${userId}/${workId}/${randomUUID()}.${ext}`;
const upload = (client, path, body = PNG, contentType = "image/png") =>
  bucket(client).upload(path, body, { contentType });
const poem = (judul) => ({
  judul: `[UJI] ${judul}`,
  deskripsi: "uji",
  kontributor: "uji",
  category_id: category.puisi,
  isi_puisi: "bait",
});
const insert = (account, row) => as[account].client.from("works").insert(row).select(COLUMNS).single();
const read = async (id, account = "bem1") => {
  const { data, error } = await as[account].client.from("works").select(COLUMNS).eq("id", id).single();
  assert.equal(error, null);
  return data;
};
const edit = (account, id, values) =>
  as[account].client.from("works").update(values).eq("id", id).select("id");
const remove = (account, id) => as[account].client.from("works").delete().eq("id", id).select("id");

/** review_karya with the updated_at the reviewer currently sees. */
async function review(account, id, status, alasan, updatedAt) {
  const seen = updatedAt ?? (await read(id)).updated_at;
  return as[account].client.rpc("review_karya", {
    p_id: id,
    p_status: status,
    p_updated_at: seen,
    p_alasan: alasan,
  });
}

const accepted = (result) => assert.equal(result.error, null);
const refused = (result, message) => assert.equal(result.error?.message, message);
const changed = (result, rows, label) => {
  assert.equal(result.error, null, label);
  assert.equal(result.data.length, rows, label);
};

async function ownFiles(account) {
  const { client, userId } = as[account];
  const folders = await bucket(client).list(userId, { limit: 100 });
  assert.equal(folders.error, null);
  const paths = [];
  for (const folder of folders.data) {
    const files = await bucket(client).list(`${userId}/${folder.name}`, { limit: 100 });
    assert.equal(files.error, null);
    paths.push(...files.data.map((file) => `${userId}/${folder.name}/${file.name}`));
  }
  return paths;
}

// Withdraw approved [UJI] works, delete the rows, then the files nothing points at.
async function cleanUp(account) {
  const { client, userId } = as[account];
  const mine = await client.from("works").select(COLUMNS).eq("pengunggah_id", userId).like("judul", "[UJI]%");
  assert.equal(mine.error, null);
  const reviewer = account === "admin" ? "bem1" : "admin";
  for (const row of mine.data) {
    if (row.status === "disetujui") accepted(await review(reviewer, row.id, "ditolak", "[UJI] pembersihan"));
    changed(await remove(account, row.id), 1, `cleanup ${account}`);
  }
  const paths = await ownFiles(account);
  if (paths.length) assert.equal((await bucket(client).remove(paths)).error, null);
}

before(async () => {
  if (skip) return;
  for (const account of ACCOUNTS) as[account] = await accountClient(account);
  for (const account of ACCOUNTS) await cleanUp(account);
  const { data, error } = await guest.from("categories").select("id,bentuk").eq("jenis", "karya");
  assert.equal(error, null);
  for (const row of data) if (row.bentuk) category[row.bentuk] = row.id;
  assert.ok(category.puisi && category.gambar, "karya categories with bentuk");
});

after(async () => {
  if (skip) return;
  for (const account of ACCOUNTS) await cleanUp(account);
});

test("R-20 a guest cannot add or review a work", { skip }, async () => {
  assert.equal((await guest.from("works").insert(poem("tamu"))).error?.code, "42501");
  const rpc = await guest.rpc("review_karya", {
    p_id: randomUUID(),
    p_status: "disetujui",
    p_updated_at: new Date().toISOString(),
  });
  assert.equal(rpc.error?.code, "42501");
});

test("R-21 a new work is always menunggu and owned by the caller", { skip }, async () => {
  const a = as.mahasiswaA.client.from("works");
  assert.equal((await a.insert({ ...poem("status"), status: "disetujui" })).error?.code, "42501");
  assert.equal(
    (await a.insert({ ...poem("milik B"), pengunggah_id: as.mahasiswaB.userId })).error?.code,
    "42501",
  );
  const created = await insert("mahasiswaA", poem("puisi A"));
  accepted(created);
  assert.equal(created.data.status, "menunggu");
  assert.equal(created.data.pengunggah_id, as.mahasiswaA.userId);
  work.a = created.data.id;
});

test("R-28 uploads: own folder, PNG or JPG, 2 MB, never overwritten", { skip }, async () => {
  const { client, userId } = as.mahasiswaA;
  const own = filePath(userId, randomUUID());
  accepted(await upload(client, own));
  assert.ok((await upload(client, own)).error, "same name again");
  assert.ok((await bucket(client).upload(own, PNG, { contentType: "image/png", upsert: true })).error, "upsert");

  const other = await upload(client, filePath(as.mahasiswaB.userId, randomUUID()));
  assert.match(other.error?.message ?? "", /row-level security/, "another account's folder");
  for (const ext of ["exe", "svg", "webp"]) {
    const result = await upload(client, filePath(userId, randomUUID(), ext));
    assert.match(result.error?.message ?? "", /row-level security/, ext);
  }
  for (const type of ["image/webp", "image/svg+xml", "application/x-msdownload"]) {
    const result = await upload(client, filePath(userId, randomUUID()), PNG, type);
    assert.match(result.error?.message ?? "", /mime type/, type);
  }
  const big = await upload(client, filePath(userId, randomUUID()), Buffer.alloc(2 * 1024 * 1024 + 1));
  assert.match(big.error?.message ?? "", /maximum allowed size/);
  assert.ok((await upload(guest, filePath(userId, randomUUID()))).error, "guest upload");

  changed(await bucket(client).remove([own]), 1, "owner removes an unused file");
});

test("R-28 an image work needs the owner's own uploaded file", { skip }, async () => {
  const { client, userId } = as.mahasiswaB;
  const id = randomUUID();
  const path = filePath(userId, id);
  accepted(await upload(client, path));

  const image = { ...poem("gambar B"), id, category_id: category.gambar, isi_puisi: null, media_path: path };
  refused(await insert("mahasiswaB", { ...image, media_path: null }), "gambar_wajib");
  refused(await insert("mahasiswaB", { ...image, media_path: filePath(userId, id) }), "file_tidak_valid");
  refused(await insert("mahasiswaA", image), "file_tidak_valid");
  accepted(await insert("mahasiswaB", image));
  work.b = id;
  work.bPath = path;

  // A file a work points at stays.
  changed(await bucket(client).remove([path]), 0, "file in use");
  accepted(await bucket(client).download(path));
});

test("R-29 a waiting work's file is closed to guests and other accounts", { skip }, async () => {
  assert.ok((await bucket(guest).createSignedUrl(work.bPath, 60)).error, "guest signed URL");
  assert.ok((await bucket(guest).download(work.bPath)).error, "guest download");
  const direct = await fetch(bucket(guest).getPublicUrl(work.bPath).data.publicUrl);
  assert.equal(direct.ok, false, "public URL");
  assert.ok((await bucket(as.mahasiswaA.client).createSignedUrl(work.bPath, 60)).error, "other student");
  accepted(await bucket(as.mahasiswaB.client).createSignedUrl(work.bPath, 60));
  accepted(await bucket(as.bem1.client).createSignedUrl(work.bPath, 60));
});

test("R-24 a student reads own waiting works, not other people's", { skip }, async () => {
  const sees = async (client) => {
    const { data, error } = await client.from("works").select("id").in("id", [work.a, work.b]);
    assert.equal(error, null);
    return data.map((row) => row.id).sort();
  };
  assert.deepEqual(await sees(guest), []);
  assert.deepEqual(await sees(as.mahasiswaA.client), [work.a]);
  assert.deepEqual(await sees(as.mahasiswaB.client), [work.b]);
  for (const account of ["bem1", "admin"]) {
    assert.deepEqual(await sees(as[account].client), [work.a, work.b].sort(), account);
  }
});

test("R-25 the owner cannot write the status or review columns", { skip }, async () => {
  for (const values of [
    { status: "disetujui" },
    { alasan_penolakan: "x" },
    { pengunggah_id: as.mahasiswaB.userId },
  ]) {
    const result = await edit("mahasiswaA", work.a, values);
    assert.equal(result.error?.code, "42501", Object.keys(values)[0]);
  }
});

test("R-26 the owner edits a waiting work; a stale review is refused", { skip }, async () => {
  const seen = (await read(work.a)).updated_at;
  changed(await edit("mahasiswaB", work.a, { judul: "[UJI] diubah B" }), 0, "other student edits");
  changed(await remove("mahasiswaB", work.a), 0, "other student deletes");
  changed(await edit("mahasiswaA", work.a, { judul: "[UJI] puisi A diubah" }), 1, "owner edits");
  refused(await review("bem1", work.a, "disetujui", undefined, seen), "berubah");
  assert.equal((await read(work.a)).status, "menunggu");
});

test("R-27 only BEM and the super admin review; rejecting needs a reason", { skip }, async () => {
  for (const account of ["mahasiswaA", "mahasiswaB", "ormawaA"]) {
    const result = await review(account, work.a, "disetujui");
    assert.equal(result.error?.code, "42501", account);
    assert.equal(result.error?.message, "tidak_berwenang", account);
  }
  for (const alasan of [undefined, "", "  \n "]) {
    refused(await review("bem1", work.a, "ditolak", alasan), "alasan_wajib");
  }
  assert.equal((await read(work.a)).status, "menunggu");
  accepted(await review("bem1", work.a, "ditolak", "[UJI] alasan"));
  accepted(await review("admin", work.b, "disetujui"));
  assert.equal((await read(work.a, "mahasiswaA")).alasan_penolakan, "[UJI] alasan");
});

test("R-23 a guest reads approved works only", { skip }, async () => {
  const { data, error } = await guest.from("works").select("id,status");
  assert.equal(error, null);
  assert.ok(data.every((row) => row.status === "disetujui"));
  assert.ok(data.some((row) => row.id === work.b));
  assert.ok(!data.some((row) => row.id === work.a));
});

test("R-29 a guest gets a signed URL for an approved work", { skip }, async () => {
  const signed = await bucket(guest).createSignedUrl(work.bPath, 300);
  accepted(signed);
  work.signedUrl = signed.data.signedUrl;
  const response = await fetch(work.signedUrl);
  assert.equal(response.status, 200);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), PNG);
});

test("R-26 the owner cannot edit a ditolak or disetujui work, nor delete a disetujui one", { skip }, async () => {
  const rejected = await read(work.a);
  changed(await edit("mahasiswaA", work.a, { judul: "[UJI] ubah ditolak" }), 0, "edit ditolak");
  assert.deepEqual(await read(work.a), rejected);
  const approved = await read(work.b);
  changed(await edit("mahasiswaB", work.b, { judul: "[UJI] ubah disetujui" }), 0, "edit disetujui");
  changed(await remove("mahasiswaB", work.b), 0, "delete disetujui");
  changed(await bucket(as.mahasiswaB.client).remove([work.bPath]), 0, "remove approved file");
  assert.deepEqual(await read(work.b), approved);
  refused(await review("bem1", work.a, "disetujui"), "status_tidak_sesuai");
  refused(await review("bem1", work.b, "disetujui"), "status_tidak_sesuai");
});

test("R-27a withdrawal needs a reason and closes the work", { skip }, async () => {
  for (const alasan of [undefined, "   "]) {
    refused(await review("bem1", work.b, "ditolak", alasan), "alasan_wajib");
  }
  assert.equal((await read(work.b)).status, "disetujui");
  accepted(await review("bem1", work.b, "ditolak", "[UJI] ditarik"));

  assert.equal((await read(work.b, "mahasiswaB")).alasan_penolakan, "[UJI] ditarik");
  assert.deepEqual((await guest.from("works").select("id").eq("id", work.b)).data, []);
  assert.ok((await bucket(guest).createSignedUrl(work.bPath, 60)).error, "new signed URL");
  // Known limit: a URL signed before the withdrawal keeps working.
  assert.equal((await fetch(work.signedUrl)).status, 200);

  changed(await edit("mahasiswaB", work.b, { judul: "[UJI] ubah ditarik" }), 0, "edit withdrawn");
  refused(await review("admin", work.b, "disetujui"), "status_tidak_sesuai");
  refused(await review("admin", work.b, "ditolak", "[UJI] lagi"), "status_tidak_sesuai");
});

test("R-26 the owner deletes a ditolak work and then its file", { skip }, async () => {
  changed(await remove("mahasiswaA", work.a), 1, "delete ditolak");
  changed(await remove("mahasiswaB", work.b), 1, "delete withdrawn");
  changed(await bucket(as.mahasiswaB.client).remove([work.bPath]), 1, "remove file");
  assert.ok((await bucket(as.bem1.client).download(`${work.bPath}?t=${Date.now()}`)).error);
});

test("R-26 the owner deletes a waiting work", { skip }, async () => {
  const created = await insert("ormawaA", poem("puisi ormawa"));
  accepted(created);
  changed(await remove("ormawaA", created.data.id), 1, "delete menunggu");
});

test("R-27b nobody reviews their own work", { skip }, async () => {
  for (const [owner, other] of [["bem1", "admin"], ["admin", "bem1"]]) {
    const created = await insert(owner, poem(`puisi ${owner}`));
    accepted(created);
    const id = created.data.id;
    refused(await review(owner, id, "disetujui"), "karya_sendiri");
    refused(await review(owner, id, "ditolak", "[UJI] sendiri"), "karya_sendiri");
    assert.equal((await read(id)).status, "menunggu");
    accepted(await review(other, id, "disetujui"));
    refused(await review(owner, id, "ditolak", "[UJI] tarik sendiri"), "karya_sendiri");
    assert.equal((await read(id)).status, "disetujui");
    accepted(await review(other, id, "ditolak", "[UJI] ditarik"));
    changed(await remove(owner, id), 1, `${owner} deletes`);
  }
});

test("R-28 at most 10 files without a work", { skip }, async () => {
  const { client, userId } = as.ormawaA;
  const paths = Array.from({ length: 10 }, () => filePath(userId, randomUUID()));
  for (const path of paths) accepted(await upload(client, path));
  const extra = filePath(userId, randomUUID());
  assert.match((await upload(client, extra)).error?.message ?? "", /row-level security/);
  changed(await bucket(client).remove(paths.slice(0, 1)), 1, "free one place");
  accepted(await upload(client, extra));
  changed(await bucket(client).remove([...paths.slice(1), extra]), 10, "clean up");
});

test("R-22 the 6th work within 24 hours is refused, also after a delete", { skip: quotaSkip }, async (t) => {
  const made = [];
  let last;
  for (let i = 0; i < 6; i += 1) {
    last = await insert("ormawaB", poem(`kuota ${i + 1}`));
    if (!last.error) made.push(last.data.id);
  }
  t.diagnostic(`accepted ${made.length} of 6`);
  assert.ok(made.length <= 5);
  refused(last, "batas_karya");
  if (made.length) changed(await remove("ormawaB", made[0]), 1, "delete one");
  refused(await insert("ormawaB", poem("kuota sesudah hapus")), "batas_karya");
});

test("R-22 parallel inserts cannot pass the limit", { skip: quotaSkip }, async (t) => {
  const results = await Promise.all(
    Array.from({ length: 8 }, (_, i) => insert("bem2", poem(`paralel ${i + 1}`))),
  );
  const made = results.filter((result) => !result.error);
  t.diagnostic(`accepted ${made.length} of 8 parallel inserts`);
  assert.ok(made.length <= 5);
  for (const result of results.filter((r) => r.error)) refused(result, "batas_karya");
});
