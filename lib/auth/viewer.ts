import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { Role } from "../admin/role-change";

export type Viewer = { userId: string; role: Role | null };

/**
 * Who is asking: identity from getClaims() (never getSession()), role from the
 * viewer's own profiles row through their session. Null means a guest; a null
 * role (no profile, or the read failed) has no access.
 */
export async function readViewer(supabase: SupabaseClient<Database>): Promise<Viewer | null> {
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return null;

  const userId = data.claims.sub;
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
  return { userId, role: (profile?.role as Role | undefined) ?? null };
}
