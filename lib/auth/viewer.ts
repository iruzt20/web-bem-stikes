import { isAuthRetryableFetchError, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { Role } from "../admin/role-change";

export type Viewer = { userId: string; role: Role | null };

/** Who is asking could not be established in time. Treat it as a denial. */
export const UNAVAILABLE = "unavailable";
export type Unavailable = typeof UNAVAILABLE;

export const AUTH_LIMIT_MS = 2000;

// Stops waiting after `ms`, without cancelling the work: auth-js retries a token
// refresh for up to 30 seconds, and aborting one halfway could lose the token
// that the Auth server has already issued.
function withLimit<T>(work: () => Promise<T>, ms: number): Promise<T | Unavailable> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<Unavailable>((resolve) => {
    timer = setTimeout(resolve, ms, UNAVAILABLE);
  });
  return Promise.race([work().catch((): Unavailable => UNAVAILABLE), limit]).finally(() => clearTimeout(timer));
}

async function claimsOf(supabase: SupabaseClient<Database>) {
  const { data, error } = await supabase.auth.getClaims();
  // Auth answered with a server error, or not at all: not the same as a guest.
  if (isAuthRetryableFetchError(error)) return UNAVAILABLE;
  return data?.claims ?? null;
}

/** getClaims() within the limit. It also refreshes an expired session. */
export function readClaims(supabase: SupabaseClient<Database>, ms = AUTH_LIMIT_MS) {
  return withLimit(() => claimsOf(supabase), ms);
}

/**
 * Who is asking: identity from getClaims() (never getSession()), role from the
 * viewer's own profiles row through their session. Null means a guest; a null
 * role (no profile) has no access. One limit covers both steps.
 */
export function readViewer(supabase: SupabaseClient<Database>, ms = AUTH_LIMIT_MS): Promise<Viewer | null | Unavailable> {
  return withLimit<Viewer | null | Unavailable>(async () => {
    const claims = await claimsOf(supabase);
    if (claims === null || claims === UNAVAILABLE) return claims;

    const userId = claims.sub;
    const { data: profile, error } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
    if (error) return UNAVAILABLE;
    return { userId, role: (profile?.role as Role | undefined) ?? null };
  }, ms);
}
