// The cap on unused files, with a stand-in for the Supabase client: a real file
// older than one hour cannot be made from a test.
import assert from "node:assert/strict";
import { test } from "node:test";
import { uploadImage } from "../../lib/karya/storage.ts";

const IMAGE = { ext: "png", contentType: "image/png", bytes: new Uint8Array(1) };
const RLS = { message: "new row violates row-level security policy" };
const ago = (minutes) => new Date(Date.now() - minutes * 60_000).toISOString();

// files: path to age in minutes. The upload is refused while 10 are unused.
function fake({ files, referenced = [], uploadError }) {
  const stored = new Map(Object.entries(files));
  const removed = [];
  let uploads = 0;
  const unused = () => [...stored.keys()].filter((path) => !referenced.includes(path)).length;
  const bucket = {
    upload: async () => {
      uploads += 1;
      return { error: uploadError ?? (unused() >= 10 ? RLS : null) };
    },
    list: async (folder, { offset }) => {
      const names = new Map();
      for (const [path, minutes] of stored) {
        if (!path.startsWith(`${folder}/`)) continue;
        const name = path.slice(folder.length + 1).split("/")[0];
        names.set(name, { name, created_at: ago(minutes) });
      }
      return { data: offset ? [] : [...names.values()], error: null };
    },
    remove: async (paths) => {
      paths.forEach((path) => stored.delete(path));
      removed.push(...paths);
      return { error: null };
    },
  };
  const query = {
    select: () => query,
    eq: () => query,
    not: async () => ({ data: referenced.map((media_path) => ({ media_path })), error: null }),
  };
  const client = {
    storage: { from: () => bucket },
    from: () => query,
    rpc: async () => ({ data: unused(), error: null }),
  };
  return { client, removed, uploads: () => uploads };
}

const files = (count, minutes) =>
  Object.fromEntries(Array.from({ length: count }, (_, i) => [`u/w${i}/f.png`, minutes]));
const send = (client) => uploadImage(client, "u", "u/new/f.png", IMAGE);

test("at the cap, old unused files are removed and the upload is retried once", async () => {
  const used = { "u/used/f.png": 500 };
  const run = fake({ files: { ...files(9, 90), "u/fresh/f.png": 5, ...used }, referenced: Object.keys(used) });
  assert.equal(await send(run.client), "ok");
  assert.equal(run.uploads(), 2);
  assert.deepEqual(run.removed.sort(), Object.keys(files(9, 90)).sort(), "not the fresh or the used file");
});

test("at the cap with only fresh files, nothing is removed", async () => {
  const run = fake({ files: files(10, 30) });
  assert.equal(await send(run.client), "batas_file_karya");
  assert.deepEqual(run.removed, []);
  assert.equal(run.uploads(), 2);
});

test("another refusal is not taken for the cap", async () => {
  const refused = fake({ files: files(2, 90), uploadError: RLS });
  assert.equal(await send(refused.client), "tidak_berwenang");
  const broken = fake({ files: {}, uploadError: { message: "fetch failed" } });
  assert.equal(await send(broken.client), "kesalahan_server");
  assert.deepEqual([...refused.removed, ...broken.removed], []);
  assert.equal(refused.uploads(), 1);
});
