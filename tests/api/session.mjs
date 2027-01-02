// Signs a test account in the way a browser does, for the HTTP tests.
import assert from "node:assert/strict";
import { createServerClient } from "@supabase/ssr";
import { CAPTCHA_TOKEN, testVariable } from "../rls/helpers.mjs";

/** The Cookie header of a signed-in browser. */
export async function signInCookie(prefix) {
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
