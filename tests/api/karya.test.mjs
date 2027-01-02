// HTTP tests of /api/karya (AC-07 to AC-10). Needs a running server:
// API_TEST_URL, default http://localhost:3000. Rows are prefixed "[UJI] API"
// and removed with their files. The tests run in order and share state.
//
// Quota: one run adds exactly one work, by the second BEM officer
// (test:rls uses the first). Requests that are refused do
// not count. The ledger cannot be cleared from here (docs/UJI_RLS.md).
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import sharp from "sharp";
import { accountClient, guestClient, skipReason, testVariable } from "../rls/helpers.mjs";
import { signInCookie } from "./session.mjs";
import { assertLocalTarget } from "./target.mjs";

const ORIGIN = assertLocalTarget(
  process.env.API_TEST_URL ?? "http://localhost:3000",
  testVariable("NEXT_PUBLIC_SUPABASE_URL"),
);

const skip = skipReason("mahasiswaA", "ormawaA", "bem2", "admin");
if (skip) console.log(`SKIPPED test:api karya: ${skip}`);

const PREFIX = "[UJI] API";
const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";
// Passes the server's trim but not the database check "\S": the only way to make
// the write fail after the upload without using up the quota.
const DB_ONLY_BLANK = "\u0085";

const cookies = {};
const category = {};
const as = {};
let png;
let jpg; // carries GPS data
let work;

const bucket = () => as.owner.client.storage.from("karya");

async function ownFiles() {
  const { userId } = as.owner;
  const folders = await bucket().list(userId, { limit: 100 });
  assert.equal(folders.error, null);
  const paths = [];
  for (const folder of folders.data) {
    const files = await bucket().list(`${userId}/${folder.name}`, { limit: 100 });
    assert.equal(files.error, null);
    paths.push(...files.data.map((file) => `${userId}/${folder.name}/${file.name}`));
  }
  return paths.sort();
}

async function ownRows() {
  const { data, error } = await as.owner.client
    .from("works")
    .select("id, judul, status, updated_at, media_path, isi_puisi, category_id")
    .eq("pengunggah_id", as.owner.userId)
    .like("judul", `${PREFIX}%`);
  assert.equal(error, null);
  return data;
}

async function cleanUp() {
  for (const row of await ownRows()) {
    if (row.status === "disetujui") {
      const { error } = await as.admin.client.rpc("review_karya", {
        p_id: row.id,
        p_status: "ditolak",
        p_updated_at: row.updated_at,
        p_alasan: "[UJI] pembersihan",
      });
      assert.equal(error, null);
    }
    assert.equal((await as.owner.client.from("works").delete().eq("id", row.id)).error, null);
  }
  const paths = await ownFiles();
  if (paths.length) assert.equal((await bucket().remove(paths)).error, null);
}

async function api(method, path, { as: account, form, json, origin = ORIGIN } = {}) {
  const headers = {};
  if (origin) headers.origin = origin;
  if (account) headers.cookie = cookies[account];
  if (json) headers["content-type"] = "application/json";
  const response = await fetch(`${ORIGIN}/api/karya${path}`, {
    method,
    headers,
    body: form ?? (json && JSON.stringify(json)),
  });
  return { status: response.status, cache: response.headers.get("cache-control"), json: await response.json() };
}

const file = (bytes, name = "gambar.png", type = "image/png") => new File([bytes], name, { type });

function form(fields) {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) if (value !== undefined) data.append(name, value);
  return data;
}

const draft = (change = {}) =>
  form({
    judul: `${PREFIX} gambar`,
    deskripsi: "uji",
    kontributor: "uji",
    categoryId: category.gambar,
    file: file(png),
    ...change,
  });

// A public page as a visitor without a session sees it.
const page = async (path) => (await fetch(`${ORIGIN}${path}`)).text();
const imageUrl = (html) => /<img[^>]+src="([^"]+\/object\/sign\/karya\/[^"]+)"/.exec(html)?.[1];

const post = (change) => api("POST", "", { as: "owner", form: draft(change) });
const patch = (fields, account = "owner") => api("PATCH", `/${work.id}`, { as: account, form: form(fields) });
const review = (account, body, id = work.id) => api("POST", `/${id}/review`, { as: account, json: body });
const current = async () => (await ownRows()).find((row) => row.id === work.id);

function refused(result, status, code) {
  assert.equal(result.status, status, JSON.stringify(result.json));
  assert.equal(result.json.error.code, code);
}

function accepted(result) {
  assert.equal(result.status, 200, JSON.stringify(result.json));
  assert.equal(result.cache, "private, no-store");
  return result.json;
}

before(async () => {
  if (skip) return;
  for (const [name, prefix] of [
    ["mahasiswaA", "TEST_MAHASISWA_A"],
    ["ormawaA", "TEST_ORMAWA_A"],
    ["owner", "TEST_BEM_2"],
    ["admin", "TEST_ADMIN"],
  ]) {
    cookies[name] = await signInCookie(prefix);
  }
  // The server must accept this testing session before anything is written.
  const me = await fetch(`${ORIGIN}/api/me`, { headers: { cookie: cookies.owner } });
  assert.equal((await me.json()).role, "pengurus_bem", "the server does not use the testing project");

  as.owner = await accountClient("bem2");
  as.admin = await accountClient("admin");

  const { data, error } = await guestClient().from("categories").select("id, jenis, bentuk");
  assert.equal(error, null);
  for (const row of data) {
    if (row.bentuk) category[row.bentuk] = row.id;
    if (row.jenis === "konsultasi") category.konsultasi = row.id;
  }
  const pixels = sharp({ create: { width: 8, height: 8, channels: 3, background: "#1d4ed8" } });
  png = await pixels.clone().png().toBuffer();
  jpg = await pixels.clone().jpeg().withExif({ IFD3: { GPSMapDatum: "UJIGPS" } }).toBuffer();
  assert.ok(jpg.includes("UJIGPS"));
  await cleanUp();
});

after(async () => {
  if (skip) return;
  await cleanUp();
  assert.deepEqual(await ownRows(), []);
  assert.deepEqual(await ownFiles(), []);
});

const writes = () => [
  ["POST", ""],
  ["PATCH", `/${UNKNOWN_ID}`],
  ["DELETE", `/${UNKNOWN_ID}`],
  ["POST", `/${UNKNOWN_ID}/review`],
];

test("K-01 a guest gets 401 and a wrong Origin 403 on every write (R-20)", { skip }, async () => {
  for (const [method, path] of writes()) {
    refused(await api(method, path), 401, "belum_masuk");
    for (const origin of ["https://example.com", null]) {
      refused(await api(method, path, { as: "admin", origin }), 403, "asal_tidak_valid");
    }
  }
});

test("K-02 category, poem and image rules are refused before the upload", { skip }, async () => {
  refused(await post({ categoryId: category.konsultasi }), 422, "kategori_tidak_valid");
  refused(await post({ categoryId: UNKNOWN_ID }), 422, "kategori_tidak_valid");
  refused(await post({ categoryId: category.puisi, file: undefined }), 422, "isi_puisi_wajib");
  refused(await post({ isiPuisi: "bait" }), 422, "isi_puisi_tidak_boleh");
  refused(await post({ file: undefined }), 422, "gambar_wajib");
  refused(await post({ judul: " " }), 422, "judul_tidak_valid");
  refused(await post({ categoryId: category.puisi, isiPuisi: "x".repeat(5001) }), 422, "isi_puisi_tidak_valid");
  refused(await api("POST", "", { as: "owner", json: { judul: "x" } }), 422, "data_tidak_valid");
  assert.deepEqual(await ownFiles(), []);
});

test("K-03 only a real PNG or JPG up to 2 MB is stored (AC-07, R-28)", { skip }, async () => {
  const webp = await sharp(png).webp().toBuffer();
  for (const [name, bytes] of [
    ["exe", Buffer.from("MZ\x90\0\x03\0\0\0")],
    ["svg", Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')],
    ["webp", webp],
    ["truncated", png.subarray(0, 20)],
  ]) {
    // The name and declared type claim a PNG.
    refused(await post({ file: file(bytes) }), 422, "file_tidak_valid");
    assert.deepEqual(await ownFiles(), [], name);
  }
  // Just over the file limit, then over the body limit.
  for (const size of [2 * 1024 * 1024 + 1, 3 * 1024 * 1024]) {
    const big = Buffer.concat([png, Buffer.alloc(size - png.length)]);
    refused(await post({ file: file(big) }), 422, "file_terlalu_besar");
  }
  assert.deepEqual(await ownFiles(), []);
});

test("K-04 a database refusal after the upload removes the new file", { skip }, async () => {
  refused(await post({ kontributor: DB_ONLY_BLANK }), 422, "kontributor_tidak_valid");
  assert.deepEqual(await ownRows(), []);
  assert.deepEqual(await ownFiles(), []);
});

test("K-05 at 10 fresh unused files the upload is refused and they stay", { skip }, async () => {
  const paths = Array.from({ length: 10 }, () => `${as.owner.userId}/${randomUUID()}/${randomUUID()}.png`);
  for (const path of paths) {
    assert.equal((await bucket().upload(path, png, { contentType: "image/png" })).error, null);
  }
  const result = await post();
  refused(result, 409, "batas_file_karya");
  assert.equal(result.json.error.message, "Terlalu banyak file belum terpakai. Coba lagi dalam satu jam.");
  assert.deepEqual(await ownFiles(), paths.sort());
  assert.equal((await bucket().remove(paths)).error, null);
});

test("K-06 a new work waits, under a server-chosen path, without metadata (AC-08, R-21)", { skip }, async () => {
  work = accepted(
    await post({
      // Claimed to be a PNG; the content decides.
      file: file(jpg),
      status: "disetujui",
      mediaPath: `${UNKNOWN_ID}/x.png`,
      media_path: `${UNKNOWN_ID}/x.png`,
      pengunggah_id: UNKNOWN_ID,
    }),
  );
  assert.equal(work.status, "menunggu");
  assert.match(work.mediaPath, new RegExp(`^${as.owner.userId}/${work.id}/[0-9a-f-]{36}\\.jpg$`));
  assert.deepEqual(await ownFiles(), [work.mediaPath]);

  const stored = await bucket().download(work.mediaPath);
  assert.equal(stored.error, null);
  assert.equal(stored.data.type, "image/jpeg");
  const bytes = Buffer.from(await stored.data.arrayBuffer());
  assert.equal(bytes.includes("UJIGPS"), false);
  assert.deepEqual(await sharp(bytes).raw().toBuffer(), await sharp(jpg).raw().toBuffer());

  const guest = await guestClient().from("works").select("id").eq("id", work.id);
  assert.deepEqual(guest.data, []);
});

test("K-07 only the owner changes or deletes a waiting work (R-26)", { skip }, async () => {
  const before = await current();
  // A student cannot see it; the super admin can, but does not own it.
  refused(await patch({ judul: `${PREFIX} lain` }, "mahasiswaA"), 404, "tidak_ditemukan");
  refused(await api("DELETE", `/${work.id}`, { as: "mahasiswaA" }), 404, "tidak_ditemukan");
  refused(await patch({ judul: `${PREFIX} lain` }, "admin"), 403, "tidak_berwenang");
  refused(await api("DELETE", `/${work.id}`, { as: "admin" }), 403, "tidak_berwenang");
  refused(await api("PATCH", "/bukan-uuid", { as: "owner", form: form({}) }), 404, "tidak_ditemukan");
  assert.deepEqual(await current(), before);
});

test("K-08 replacing the image removes the old file; a failed change removes the new one", { skip }, async () => {
  const replaced = accepted(await patch({ file: file(png) }));
  assert.notEqual(replaced.mediaPath, work.mediaPath);
  assert.match(replaced.mediaPath, /\.png$/);
  assert.deepEqual(await ownFiles(), [replaced.mediaPath]);

  const before = await current();
  refused(await patch({ file: file(jpg), kontributor: DB_ONLY_BLANK }), 422, "kontributor_tidak_valid");
  refused(await patch({ file: file(Buffer.from("MZ")) }), 422, "file_tidak_valid");
  refused(await patch({ hapusGambar: "true" }), 422, "gambar_wajib");
  refused(await patch({ isiPuisi: "bait" }), 422, "isi_puisi_tidak_boleh");
  refused(await patch({ categoryId: category.konsultasi }), 422, "kategori_tidak_valid");
  refused(await patch({ categoryId: category.puisi }), 422, "isi_puisi_wajib");
  assert.deepEqual(await current(), before);
  assert.deepEqual(await ownFiles(), [replaced.mediaPath]);
  work = replaced;
});

test("K-09 switching to a poem and back, with and without a cover", { skip }, async () => {
  const poem = accepted(await patch({ categoryId: category.puisi, isiPuisi: "satu\r\ndua", hapusGambar: "true" }));
  assert.equal(poem.isiPuisi, "satu\ndua");
  assert.equal(poem.mediaPath, null);
  assert.deepEqual(await ownFiles(), []);

  // The same poem again, as the only field.
  const again = accepted(await patch({ isiPuisi: "satu\r\ndua" }));
  assert.equal(again.isiPuisi, "satu\ndua");

  const image = accepted(await patch({ categoryId: category.gambar, file: file(png) }));
  assert.equal(image.isiPuisi, null);
  assert.deepEqual(await ownFiles(), [image.mediaPath]);
  work = image;
});

test("K-10 review is for BEM, never their own work, and needs a current time (AC-10, R-27)", { skip }, async () => {
  const seen = work.updatedAt;
  const approve = { status: "disetujui", updatedAt: seen };
  for (const account of ["mahasiswaA", "ormawaA"]) {
    refused(await review(account, approve), 403, "tidak_berwenang");
  }
  refused(await review("owner", approve), 403, "karya_sendiri");
  refused(await review("admin", { status: "ditolak", updatedAt: seen }), 422, "alasan_wajib");
  refused(await review("admin", { status: "x", updatedAt: seen }), 422, "status_tidak_valid");
  refused(await review("admin", { status: "disetujui" }), 422, "data_tidak_valid");
  refused(await review("admin", approve, UNKNOWN_ID), 404, "karya_tidak_ada");

  work = accepted(await patch({ judul: `${PREFIX} gambar diubah` }));
  refused(await review("admin", approve), 409, "berubah");
  assert.equal((await current()).status, "menunggu");

  // The public list is read, and so cached, before the approval.
  assert.equal((await page("/karya")).includes(work.judul), false);

  assert.deepEqual(accepted(await review("admin", { status: "disetujui", updatedAt: work.updatedAt })), {
    id: work.id,
    status: "disetujui",
  });
});

test("K-11 an approved work is closed to its owner; withdrawal makes it final", { skip }, async () => {
  const approved = await current();

  // Approval showed the work at once, and the next read comes from the cache:
  // the same signed URL, although a second has passed.
  const detail = `/karya/${work.id}`;
  assert.ok((await page("/karya")).includes(approved.judul), "in the list after approval");
  const first = await page(detail);
  assert.ok(first.includes(approved.judul) && imageUrl(first), "detail with its image");
  await new Promise((resolve) => setTimeout(resolve, 1100));
  assert.equal(imageUrl(await page(detail)), imageUrl(first), "cached");
  refused(await patch({ judul: `${PREFIX} lain` }), 409, "status_tidak_sesuai");
  refused(await api("DELETE", `/${work.id}`, { as: "owner" }), 409, "status_tidak_sesuai");
  refused(await patch({ judul: `${PREFIX} lain` }, "mahasiswaA"), 403, "tidak_berwenang");
  refused(await review("admin", { status: "disetujui", updatedAt: approved.updated_at }), 409, "status_tidak_sesuai");

  accepted(await review("admin", { status: "ditolak", updatedAt: approved.updated_at, alasan: "[UJI] ditarik" }));
  // The withdrawal clears the cache: gone on the very next request.
  assert.equal((await page("/karya")).includes(approved.judul), false, "list after withdrawal");
  const gone = await page(detail);
  assert.equal(gone.includes(approved.judul), false, "detail after withdrawal");
  assert.ok(gone.includes("Karya tidak ditemukan."));

  refused(await patch({ judul: `${PREFIX} lain` }), 409, "status_tidak_sesuai");
  assert.equal((await current()).media_path, work.mediaPath);
});

test("K-12 deleting a work removes its file", { skip }, async () => {
  assert.deepEqual(accepted(await api("DELETE", `/${work.id}`, { as: "owner" })), { id: work.id });
  assert.deepEqual(await ownRows(), []);
  assert.deepEqual(await ownFiles(), []);
});
