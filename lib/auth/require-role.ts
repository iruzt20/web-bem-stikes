import "server-only";
import { hasRole } from "@/lib/auth/roles";
import { readViewer } from "@/lib/auth/viewer";
import type { Role } from "@/lib/admin/role-change";
import { createSupabaseServerClient } from "@/lib/supabase/server-session";

// The shared role check of Server Components and Route Handlers. It decides
// what to show and when to stop early; RLS and RPC enforce access.
export async function getViewer() {
  return readViewer(await createSupabaseServerClient());
}

export async function requireRole(allowed: readonly Role[]) {
  const supabase = await createSupabaseServerClient();
  const viewer = await readViewer(supabase);
  if (!viewer) return { status: "guest" as const, supabase };
  if (!hasRole(viewer.role, allowed)) return { status: "forbidden" as const, supabase };
  return { status: "ok" as const, supabase, userId: viewer.userId };
}
