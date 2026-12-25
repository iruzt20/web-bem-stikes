// Shared helpers for the access tests (docs/UJI_RLS.md).
// Uses the anon key and real account sessions only; never service_role.
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { createClient } from "@supabase/supabase-js";

const TESTING_HOST = "hjevzpnifguewwqdupzt.supabase.co";

// CAPTCHA is on in the testing project with Cloudflare's always-pass test
// secret, which accepts this dummy token.
export const CAPTCHA_TOKEN = "XXXX.DUMMY.TOKEN.XXXX";

const ACCOUNTS = {
  mahasiswaA: "TEST_MAHASISWA_A",
  mahasiswaB: "TEST_MAHASISWA_B",
  ormawaA: "TEST_ORMAWA_A",
  ormawaB: "TEST_ORMAWA_B",
  bem1: "TEST_BEM_1",
  bem2: "TEST_BEM_2",
  admin: "TEST_ADMIN",
};

// Read the env files without copying unrelated values (old secrets) into the
// process. Values already set in the environment win.
function readEnv() {
  const env = {};
  for (const name of [".env.local", ".env.test.local"]) {
    const url = new URL(`../../${name}`, import.meta.url);
    if (existsSync(url)) Object.assign(env, parseEnv(readFileSync(url, "utf8")));
  }
  const wanted = (key) => key.startsWith("TEST_") || key.startsWith("NEXT_PUBLIC_SUPABASE_");
  return Object.fromEntries(
    Object.entries({ ...env, ...process.env }).filter(([key]) => wanted(key)),
  );
}

const env = readEnv();

/** Value of an optional TEST_* variable, or undefined. */
export function testVariable(name) {
  return env[name];
}

/** Returns false when the test can run, otherwise the reason it is skipped. */
export function skipReason(...accounts) {
  const required = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"];
  for (const account of accounts) {
    required.push(`${ACCOUNTS[account]}_EMAIL`, `${ACCOUNTS[account]}_PASSWORD`);
  }
  const missing = required.filter((key) => !env[key]);
  if (missing.length === 0) return false;
  return `missing variables: ${missing.join(", ")} (test accounts P2/P3, see docs/UJI_RLS.md)`;
}

/** Client without a session (anon key only). */
export function guestClient() {
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  if (new URL(url).host !== TESTING_HOST) {
    throw new Error("Access tests only run against the testing project.");
  }
  return createClient(url, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

const sessions = new Map();

/** One signed-in client per account, reused across tests in the same file. */
export function accountClient(account) {
  if (!sessions.has(account)) {
    sessions.set(account, signIn(account));
  }
  return sessions.get(account);
}

async function signIn(account) {
  const client = guestClient();
  const { data, error } = await client.auth.signInWithPassword({
    email: env[`${ACCOUNTS[account]}_EMAIL`],
    password: env[`${ACCOUNTS[account]}_PASSWORD`],
    options: { captchaToken: CAPTCHA_TOKEN },
  });
  if (error) throw new Error(`Sign-in failed for ${account}: ${error.message}`);
  return { client, userId: data.user.id };
}
