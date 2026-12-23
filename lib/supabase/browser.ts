import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database";

// Cookie-based browser client. The old localStorage client in ./client.ts stays
// until the old pages are replaced; the two do not share a session.
export function createSupabaseBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error("Supabase environment variables are not set.");
  }

  // createBrowserClient returns the same instance on every call in the browser.
  return createBrowserClient<Database>(url, anonKey);
}
