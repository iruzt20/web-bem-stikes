// Time limit on Auth checks (T3.1.2c-auth), over HTTP. A local proxy in front of
// the testing project breaks only /auth/. The app is built to point at it, and
// built again normally afterwards: after an interrupted run, run `npm run build`.
// Uses ports 3101 and 54999. Rows are prefixed "[UJI] AUTH" and removed.
//
// Groups can run one at a time: --test-name-pattern="^G2". AUTH_KEEP_BUILD=1
// keeps the proxy build for the next group; AUTH_RESULTS=<file> appends each
// result to that file as soon as it is known.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { appendFileSync, existsSync, readdirSync, readFileSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import { after, before, test } from "node:test";
import { createServerClient } from "@supabase/ssr";
import { accountClient, CAPTCHA_TOKEN, guestClient, skipReason, testVariable } from "../rls/helpers.mjs";

const PROXY_PORT = 54999;
const APP = "http://localhost:3101";
const NEXT = "node_modules/next/dist/bin/next";
const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";
const PREFIX = "[UJI] AUTH";

const skip = skipReason("mahasiswaA", "bem1", "admin");
if (skip) console.log(`SKIPPED test:auth: ${skip}`);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function log(line) {
  console.log(line);
  if (process.env.AUTH_RESULTS) appendFileSync(process.env.AUTH_RESULTS, `${line}\n`);
}

/** Whether .next already points at the proxy. */
const builtForProxy = () =>
  existsSync(".next/BUILD_ID") &&
  readdirSync(".next/server", { recursive: true }).some(
    (file) => file.endsWith(".js") && readFileSync(`.next/server/${file}`, "utf8").includes(`127.0.0.1:${PROXY_PORT}`),
  );

// --- the proxy in front of Auth and the database ---------------------------
let mode = "ok"; // ok | 503 | hang | delay-token | lose-token
let tokenReplies = []; // upstream status of each refresh, as it arrived
let upstream;

const proxy = http.createServer((req, res) => {
  const auth = req.url.startsWith("/auth/");
  const refresh = req.url.startsWith("/auth/v1/token");
  if (auth && mode === "hang") return;
  if (auth && mode === "503") {
    res.writeHead(503, { "content-type": "application/json" });
    return res.end("{}");
  }
  const forward = https.request(
    { host: upstream.host, path: req.url, method: req.method, headers: { ...req.headers, host: upstream.host } },
    (answer) => {
      const current = refresh ? mode : "ok";
      if (refresh) tokenReplies.push(answer.statusCode);
      const reply = () => {
        res.writeHead(answer.statusCode, answer.headers);
        answer.pipe(res);
      };
      // The Auth server has already rotated the token in both cases.
      if (current === "lose-token") return answer.resume();
      if (current === "delay-token") return void setTimeout(reply, 4000);
      reply();
    },
  );
  forward.on("error", () => res.destroy());
  req.pipe(forward);
});

// --- the app under test ----------------------------------------------------
let server;

// A build blocks the event loop, so only spawnSync itself can limit it.
const BUILD_LIMIT = 300_000;
const STEP_LIMIT = 15_000;

function build(extra) {
  const result = spawnSync(process.execPath, [NEXT, "build"], { env: { ...process.env, ...extra }, encoding: "utf8", timeout: BUILD_LIMIT });
  assert.equal(result.status, 0, result.error?.message ?? result.stderr);
}

/** One step of the cleanup: it gets a time limit, and a failure does not skip the next one. */
async function step(label, work) {
  let timer;
  try {
    const late = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`no result in ${STEP_LIMIT} ms`)), STEP_LIMIT);
    });
    await Promise.race([work(), late]);
  } catch (error) {
    log(`# cleanup, ${label}: FAILED, ${error.message}`);
    process.exitCode = 1;
  } finally {
    clearTimeout(timer);
  }
}

async function stop() {
  if (!server) return;
  // A server that has already exited sends no second "exit".
  if (server.exitCode === null && server.signalCode === null) {
    const exited = new Promise((resolve) => server.once("exit", resolve));
    server.kill();
    await exited;
  }
  server = undefined;
}

/** A new process, so no signing key is cached yet. */
async function restart() {
  await stop();
  server = spawn(process.execPath, [NEXT, "start", "-p", "3101"], {
    env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${PROXY_PORT}` },
    stdio: "ignore",
  });
  for (let i = 0; i < 100; i++) {
    if (await fetch(`${APP}/favicon.ico`).then(() => true, () => false)) return;
    await sleep(100);
  }
  throw new Error("the app did not start");
}

// --- sessions, held as the browser's cookies -------------------------------
async function signIn(prefix) {
  const jar = new Map();
  const client = createServerClient(testVariable("NEXT_PUBLIC_SUPABASE_URL"), testVariable("NEXT_PUBLIC_SUPABASE_ANON_KEY"), {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => list.forEach(({ name, value }) => jar.set(name, value)),
    },
  });
  const { error } = await client.auth.signInWithPassword({
    email: testVariable(`${prefix}_EMAIL`),
    password: testVariable(`${prefix}_PASSWORD`),
    options: { captchaToken: CAPTCHA_TOKEN },
  });
  assert.equal(error, null, prefix);
  // The cookie is named after the Supabase host the app uses: the proxy.
  return new Map([...jar].map(([name, value]) => [name.replace(/^sb-[a-z0-9]+-/, "sb-127-"), value]));
}

/** The same session marked as expired, so the server has to refresh it. */
function expired(jar) {
  const names = [...jar.keys()].sort();
  const text = names.map((name) => jar.get(name)).join("");
  const session = JSON.parse(Buffer.from(text.replace(/^base64-/, ""), "base64url").toString());
  session.expires_at = Math.floor(Date.now() / 1000) - 60;
  return new Map([[names[0].replace(/\.\d+$/, ""), `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`]]);
}

/** The browser's cookies after a response. */
function cookiesAfter(setCookie) {
  const jar = new Map();
  for (const line of setCookie) {
    const [pair] = line.split(";");
    const at = pair.indexOf("=");
    if (pair.slice(at + 1) && !/max-age=0/i.test(line)) jar.set(pair.slice(0, at), pair.slice(at + 1));
  }
  return jar;
}

async function send(method, path, { jar, headers = {}, body } = {}) {
  const all = { origin: APP, "content-type": "application/json", ...headers };
  if (jar) all.cookie = [...jar].map(([name, value]) => `${name}=${value}`).join("; ");
  const start = Date.now();
  const response = await fetch(APP + path, {
    method,
    headers: all,
    body: body && JSON.stringify(body),
    redirect: "manual",
    signal: AbortSignal.timeout(20_000),
  });
  const text = await response.text();
  return {
    status: response.status,
    ms: Date.now() - start,
    text,
    code: text.startsWith("{") ? JSON.parse(text).error?.code : undefined,
    setCookie: response.headers.getSetCookie(),
    location: response.headers.get("location"),
  };
}

// --- targets: what "allowed" and "denied" look like ------------------------
let emails = []; // the accounts the protected page lists

const TARGETS = {
  public: ["GET", "/kegiatan?bulan=2027-01"],
  other: ["GET", "/karya"],
  page: ["GET", "/admin/pengguna"],
  api: ["DELETE", `/api/kegiatan/${UNKNOWN_ID}`],
  me: ["GET", "/api/me"],
};

function verdict(name, r) {
  if (name === "public") {
    return r.status === 200 && r.text.includes("Kalender Kegiatan") && !r.text.includes("Agenda tidak dapat dimuat") ? "shown" : "BROKEN";
  }
  if (name === "other") return r.status === 200 ? "shown" : "BROKEN";
  if (name === "page") {
    const leaked = emails.filter((email) => r.text.includes(email)).length;
    if (r.status === 200 && leaked > 0 && r.text.includes("Ubah peran dan ormawa")) return "allowed";
    if (leaked === 0 && !r.text.includes("Ubah peran dan ormawa") && r.text.includes("Layanan masuk sedang bermasalah")) return "denied";
    return "UNEXPECTED";
  }
  if (name === "api") {
    if (r.status === 404 && r.code === "tidak_ditemukan") return "allowed";
    return r.status === 503 && r.code === "layanan_masuk_bermasalah" ? "denied" : "UNEXPECTED";
  }
  if (r.status === 200 && r.text.includes('"super_admin"')) return "allowed";
  return r.status === 503 && r.code === "layanan_masuk_bermasalah" && !r.text.includes("super_admin") ? "denied" : "UNEXPECTED";
}

before(async () => {
  if (skip) return;
  upstream = new URL(testVariable("NEXT_PUBLIC_SUPABASE_URL"));
  guestClient(); // throws unless this is the testing project
  await new Promise((resolve) => proxy.listen(PROXY_PORT, "127.0.0.1", resolve));
  if (!(process.env.AUTH_KEEP_BUILD && builtForProxy())) build({ NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${PROXY_PORT}` });
  const { client } = await accountClient("admin");
  const { data, error } = await client.from("profiles").select("email").order("email").order("id").limit(25);
  assert.equal(error, null);
  emails = data.map((row) => row.email);
});

after(async () => {
  if (skip) return;
  mode = "ok";
  await step("stop the app", stop);
  server?.kill("SIGKILL");
  await step("close the proxy", async () => {
    proxy.closeAllConnections();
    proxy.close();
  });
  await step("remove [UJI] rows", async () => {
    const { client } = await accountClient("bem1");
    const { error } = await client.from("calendar_events").delete().like("judul", `${PREFIX}%`);
    assert.equal(error, null);
  });
  await step("normal build", async () => {
    if (!process.env.AUTH_KEEP_BUILD) build({});
  });
  // Whatever still holds the event loop must not keep the run open. The timer is
  // unref'd: it fires only if something else is keeping the process alive.
  setTimeout(() => {
    log(`# cleanup: forced exit; still open: ${process.getActiveResourcesInfo().join(", ")}`);
    process.exit();
  }, 5_000).unref();
});

// --- 1. the matrix ---------------------------------------------------------
const ROUTES = ["public", "page", "api"];

// Each route has its own bundle and so its own signing-key cache: warming the
// server means one healthy request to every route under test.
async function warm(jar) {
  mode = "ok";
  await restart();
  for (const name of ROUTES) {
    const got = verdict(name, await send(...TARGETS[name], { jar }));
    assert.equal(got, name === "public" ? "shown" : "allowed", `warm-up ${name}`);
  }
}

async function cell(problems, label, name, auth, jar, want) {
  mode = auth;
  const result = await send(...TARGETS[name], { jar });
  const got = verdict(name, result);
  const expected = name === "public" ? "shown" : want;
  // The calendar does not wait for Auth; nothing may wait much past 2 s.
  const limit = name === "public" ? 1500 : 3000;
  const ok = got === expected && result.ms <= limit;
  log(`${label} ${TARGETS[name].join(" ").replace(UNKNOWN_ID, ":id")} -> ${result.status} ${got} ${result.ms} ms ${ok ? "ok" : `FAIL (expected ${expected}, at most ${limit} ms)`}`);
  if (!ok) problems.push(`${label} ${name}`);
}

test("G2 warm server: valid and expired token, Auth ok, 503, not responding", { skip }, async () => {
  const problems = [];
  for (const token of ["valid", "expired"]) {
    for (const auth of ["ok", "503", "hang"]) {
      mode = "ok";
      const signedIn = await signIn("TEST_ADMIN");
      await warm(signedIn);
      const jar = token === "valid" ? signedIn : expired(signedIn);
      // A still-valid token is verified on the server itself once the signing
      // key is cached, so a warm server lets it in without Auth.
      const want = token === "expired" && auth !== "ok" ? "denied" : "allowed";
      for (const name of ROUTES) await cell(problems, `warm ${token} auth=${auth}`, name, auth, jar, want);
    }
  }
  assert.deepEqual(problems, []);
});

test("G3 freshly started server: valid token, Auth 503 and not responding", { skip }, async () => {
  const problems = [];
  mode = "ok";
  const jar = await signIn("TEST_ADMIN");
  for (const auth of ["503", "hang"]) {
    for (const name of ROUTES) {
      mode = "ok";
      await restart();
      await cell(problems, `fresh valid auth=${auth}`, name, auth, jar, "denied");
    }
  }
  assert.deepEqual(problems, []);
});

// --- 2. writes while Auth cannot verify the visitor ------------------------
async function calendar() {
  const { client } = await accountClient("bem1");
  const { data, error } = await client
    .from("calendar_events")
    .select("id, judul, deskripsi, event_start, event_end, lokasi, penyelenggara_id")
    .order("id");
  assert.equal(error, null);
  return data;
}

test("G4 POST, PATCH, and DELETE leave a real row unchanged and add none", { skip }, async () => {
  mode = "ok";
  await restart();
  const admin = await signIn("TEST_ADMIN");
  const { data: organizer } = await guestClient().from("ormawa").select("id").eq("kode", "bem").single();
  const draft = (label) => ({
    judul: `${PREFIX} ${label}`,
    deskripsi: "",
    eventStart: "2027-03-01T09:00:00+07:00",
    eventEnd: null,
    lokasi: "[UJI] Aula",
    penyelenggaraId: organizer.id,
  });
  const made = await send("POST", "/api/kegiatan", { jar: admin, body: draft("tetap") });
  assert.equal(made.status, 200, made.text);
  const id = JSON.parse(made.text).id;
  const before = await calendar();

  const writes = [
    ["POST", "/api/kegiatan", draft("tambahan")],
    ["PATCH", `/api/kegiatan/${id}`, { judul: `${PREFIX} diubah` }],
    ["DELETE", `/api/kegiatan/${id}`, undefined],
  ];
  const cases = [
    ["expired", "warm"],
    ["expired", "fresh"],
    ["valid", "fresh"],
  ];
  for (const [token, state] of cases) {
    for (const auth of ["503", "hang"]) {
      mode = "ok";
      const signedIn = await signIn("TEST_ADMIN");
      const jar = token === "valid" ? signedIn : expired(signedIn);
      if (state === "warm") {
        await restart();
        assert.equal((await send(...TARGETS.api, { jar: signedIn })).status, 404);
      }
      const cells = [];
      for (const [method, path, body] of writes) {
        mode = "ok";
        if (state === "fresh") await restart();
        mode = auth;
        const result = await send(method, path, { jar, body });
        cells.push(`${method} ${result.status} ${result.ms} ms`);
        assert.equal(result.status, 503, `${token}/${state}/${auth} ${method}`);
        assert.equal(result.code, "layanan_masuk_bermasalah");
        assert.ok(result.ms < 3000, `${result.ms} ms`);
      }
      assert.deepEqual(await calendar(), before, `${token}/${state}/${auth}`);
      log(`write ${token}/${auth}/${state}: ${cells.join(", ")}; rows unchanged (${before.length})`);
    }
  }

  // Control: the check above can see a write. A verified token on a warm server
  // is allowed to write while Auth is down.
  mode = "ok";
  await restart();
  assert.equal((await send(...TARGETS.api, { jar: admin })).status, 404);
  mode = "503";
  const allowed = await send("PATCH", `/api/kegiatan/${id}`, { jar: admin, body: { judul: `${PREFIX} kontrol` } });
  log(`control valid/503/warm PATCH: ${allowed.status} ${allowed.ms} ms (token verified locally)`);
  assert.equal(allowed.status, 200);
  mode = "ok";
  assert.equal((await send("DELETE", `/api/kegiatan/${id}`, { jar: admin })).status, 200);
  const rows = await calendar();
  assert.equal(rows.some((row) => row.judul.startsWith(PREFIX)), false);
  log(`[UJI] rows removed; ${rows.length} events remain`);
});

// --- 3. the internal header from outside -----------------------------------
test("G2 a client's own header never grants access", { skip }, async () => {
  mode = "ok";
  await restart();
  const admin = await signIn("TEST_ADMIN");
  const student = await signIn("TEST_MAHASISWA_A");
  const headers = { "x-auth-unavailable": "1" };
  const [method, path] = TARGETS.api;
  const before = await calendar();
  const show = async (label, request, expected) => {
    const r = await request;
    log(`header: ${label} -> ${r.status}${r.code ? ` ${r.code}` : ""}${r.location ? ` to ${new URL(r.location, APP).pathname}` : ""}`);
    expected(r);
  };
  const status = (value) => (r) => assert.equal(r.status, value);

  await show("guest DELETE", send(method, path, { headers }), status(401));
  await show("student DELETE", send(method, path, { jar: student, headers }), status(403));
  await show("super admin DELETE (header dropped)", send(method, path, { jar: admin, headers }), status(404));
  await show("super admin /api/me (header dropped)", send("GET", "/api/me", { jar: admin, headers }), status(200));
  await show("guest /admin/pengguna", send("GET", "/admin/pengguna", { headers }), status(307));
  await show("student /admin/pengguna", send("GET", "/admin/pengguna", { jar: student, headers }), (r) => {
    assert.ok(r.text.includes("tidak berwenang"));
    assert.equal(emails.some((email) => r.text.includes(email)), false);
  });
  // proxy.ts does not run on paths ending in an image extension, so the header
  // arrives: it can only deny.
  await show("super admin DELETE past proxy.ts", send(method, "/api/kegiatan/x.png", { jar: admin, headers }), status(503));
  await show("guest DELETE past proxy.ts", send(method, "/api/kegiatan/x.png", { headers }), status(503));
  await show("super admin past proxy.ts, no header", send(method, "/api/kegiatan/x.png", { jar: admin }), status(404));
  assert.deepEqual(await calendar(), before);
});

// --- 4. a refresh cut off halfway ------------------------------------------
for (const [label, cut, wait] of [
  ["a slow refresh, tried again at once", "delay-token", 0],
  ["a slow refresh, tried again after 15 s", "delay-token", 15_000],
  ["a lost refresh response, tried again after 15 s", "lose-token", 15_000],
]) {
  test(`G5 ${label}: still signed in`, { skip }, async () => {
    mode = "ok";
    await restart();
    const signedIn = await signIn("TEST_ADMIN");
    assert.equal((await send(...TARGETS.api, { jar: signedIn })).status, 404);
    const old = expired(signedIn);

    tokenReplies = [];
    mode = cut;
    const first = await send(...TARGETS.api, { jar: old });
    assert.equal(first.status, 503);
    assert.deepEqual(first.setCookie, [], "the cookies are left alone");
    assert.equal(tokenReplies[0], 200, "the Auth server had rotated the token");
    mode = "ok";
    await sleep(wait);

    const again = await send(...TARGETS.api, { jar: old });
    assert.equal(again.status, 404, `signed out: ${again.status} ${again.code}`);
    const fresh = cookiesAfter(again.setCookie);
    assert.ok(fresh.size > 0, "the refreshed session is stored");
    // The new cookies work, and so does the refresh after that one.
    assert.equal((await send(...TARGETS.api, { jar: fresh })).status, 404);
    await sleep(11_000);
    const chain = await send(...TARGETS.api, { jar: expired(fresh) });
    assert.equal(chain.status, 404, `signed out later: ${chain.status} ${chain.code}`);
    log(`refresh ${label}: cut ${first.status} ${first.ms} ms, no Set-Cookie; old cookie ${again.status}; next refresh ${chain.status}`);
  });
}
