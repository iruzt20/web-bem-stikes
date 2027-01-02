// proxy.ts itself, called directly (T3.1.2c-auth). Auth is a local stub; the
// session below is made up and holds no real value.
import assert from "node:assert/strict";
import http from "node:http";
import { registerHooks } from "node:module";
import { after, before, test } from "node:test";
import { NextRequest } from "next/server.js";

const root = new URL("../../", import.meta.url);
// The "@/..." alias and "next/server", as the app's bundler resolves them.
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("@/")) return next(new URL(`${specifier.slice(2)}.ts`, root).href, context);
    return next(specifier === "next/server" ? "next/server.js" : specifier, context);
  },
});

const HEADER = "x-auth-unavailable";
const COOKIE = "sb-127-auth-token";
let answer = 503;
let calls = 0;
const auth = http.createServer((req, res) => {
  calls++;
  if (answer === "hang") return;
  res.writeHead(answer, { "content-type": "application/json" });
  res.end(answer === 400 ? '{"code":"refresh_token_not_found","msg":"gone"}' : "{}");
});

let proxy;
before(async () => {
  await new Promise((resolve) => auth.listen(0, "127.0.0.1", resolve));
  process.env.NEXT_PUBLIC_SUPABASE_URL = `http://127.0.0.1:${auth.address().port}`;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key-of-the-stub";
  ({ proxy } = await import("../../proxy.ts"));
});
after(() => {
  auth.closeAllConnections();
  auth.close();
});

const expiredCookie = () => {
  const session = { access_token: "a.b.c", refresh_token: "made-up", expires_at: 1, token_type: "bearer", user: { id: "u" } };
  return `${COOKIE}=base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`;
};
const request = (path, headers) => new NextRequest(`http://localhost${path}`, { headers });

// What NextResponse.next({ request }) forwards to the page or route handler.
const forwarded = (response, name) =>
  (response.headers.get("x-middleware-override-headers") ?? "").split(",").includes(name)
    ? response.headers.get(`x-middleware-request-${name}`)
    : null;

test("a header sent from outside is removed on every kind of path", async () => {
  for (const path of ["/kegiatan", "/karya", "/api/kegiatan", "/api/me", "/bem/kegiatan", "/admin/pengguna"]) {
    const response = await proxy(request(path, { [HEADER]: "1", "x-other": "kept" }));
    assert.equal(forwarded(response, HEADER), null, path);
    // A redirect forwards nothing; every other answer keeps other headers.
    if (!response.headers.has("location")) assert.equal(forwarded(response, "x-other"), "kept", path);
  }
});

test("the calendar pages do not contact Auth, even with an expired session", async () => {
  calls = 0;
  for (const path of ["/kegiatan", "/kegiatan/11000000-0000-4000-8000-000000000001"]) {
    const response = await proxy(request(path, { cookie: expiredCookie() }));
    assert.deepEqual(response.headers.getSetCookie(), []);
  }
  assert.equal(calls, 0);
});

test("public works pages do not contact Auth; the form and own works are still checked", async () => {
  answer = 503;
  calls = 0;
  for (const path of ["/karya", "/karya/22000000-0000-4000-8000-000000000001"]) {
    const response = await proxy(request(path, { cookie: expiredCookie() }));
    assert.deepEqual(response.headers.getSetCookie(), []);
    assert.equal(forwarded(response, HEADER), null, path);
  }
  assert.equal(calls, 0);
  for (const path of ["/karya/baru", "/karya/saya"]) {
    calls = 0;
    const response = await proxy(request(path, { cookie: expiredCookie() }));
    assert.ok(calls > 0, path);
    assert.equal(forwarded(response, HEADER), "1", path);
  }
});

test("Auth 503: marked unavailable within the limit, no redirect, a late setAll is ignored", async () => {
  answer = 503;
  const start = Date.now();
  const incoming = request("/admin/pengguna", { cookie: expiredCookie() });
  const response = await proxy(incoming);
  assert.ok(Date.now() - start < 3000);
  assert.equal(forwarded(response, HEADER), "1");
  assert.equal(response.headers.get("location"), null);
  assert.deepEqual(response.headers.getSetCookie(), []);

  // The refresh still running now gets a final refusal, which removes the
  // session in auth-js. That must not reach this request or response.
  answer = 400;
  await new Promise((resolve) => setTimeout(resolve, 6000));
  assert.deepEqual(response.headers.getSetCookie(), []);
  assert.ok(incoming.cookies.get(COOKIE)?.value, "the session cookie is still there");
});

test("Auth not answering: marked unavailable after the limit, cookies untouched", async () => {
  answer = "hang";
  const start = Date.now();
  const response = await proxy(request("/api/kegiatan", { cookie: expiredCookie(), [HEADER]: "from outside" }));
  const ms = Date.now() - start;
  assert.ok(ms >= 1900 && ms < 3000, `${ms} ms`);
  assert.equal(forwarded(response, HEADER), "1");
  assert.deepEqual(response.headers.getSetCookie(), []);
});
