import "server-only";
import { headers } from "next/headers";
import { AUTH_UNAVAILABLE_HEADER, hasRole } from "@/lib/auth/roles";
import { readViewer, UNAVAILABLE } from "@/lib/auth/viewer";
import type { Role } from "@/lib/admin/role-change";
import { createSupabaseServerClient } from "@/lib/supabase/server-session";

// The shared role check of Server Components and Route Handlers. It decides
// what to show and when to stop early; RLS and RPC enforce access.

// Set by proxy.ts when it gave up waiting for Auth. It only ever denies, so a
// value that reaches here from outside cannot grant anything. Denying at once
// also keeps a Server Component, which cannot store cookies, from starting a
// second token refresh.
async function proxyGaveUp() {
  return (await headers()).has(AUTH_UNAVAILABLE_HEADER);
}

export async function getViewer() {
  if (await proxyGaveUp()) return UNAVAILABLE;
  return readViewer(await createSupabaseServerClient());
}

/** Callers must deny unless the status is "ok". Only "ok" carries a client. */
export async function requireRole(allowed: readonly Role[]) {
  if (await proxyGaveUp()) return { status: "unavailable" as const };

  const supabase = await createSupabaseServerClient();
  const viewer = await readViewer(supabase);
  if (viewer === UNAVAILABLE) return { status: "unavailable" as const };
  if (!viewer) return { status: "guest" as const };
  if (!hasRole(viewer.role, allowed)) return { status: "forbidden" as const };
  return { status: "ok" as const, supabase, userId: viewer.userId };
}
