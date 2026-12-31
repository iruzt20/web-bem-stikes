import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { AUTH_UNAVAILABLE_HEADER, guardTarget, isGuardedPath, isSessionFreePath } from "@/lib/auth/roles";
import { readClaims, readViewer, UNAVAILABLE, type Viewer } from "@/lib/auth/viewer";
import type { Database } from "@/types/database";

// Verifies and refreshes the session cookie on every request. On /admin and
// /bem it also redirects the display of visitors who have no use for the page.
// It authorizes nothing: access is enforced by RLS and RPC. It waits for Auth
// for a limited time only, then lets the request through marked as unavailable.
export async function proxy(request: NextRequest) {
  // Only this file may set the header; a value sent by a client is dropped.
  request.headers.delete(AUTH_UNAVAILABLE_HEADER);

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return NextResponse.next({ request });

  const { pathname, search } = request.nextUrl;
  let response = NextResponse.next({ request });
  if (isSessionFreePath(pathname)) return response;

  // True once the wait is over: a refresh that finishes later must not touch
  // this request or response.
  let closed = false;

  const supabase = createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        if (closed) return;
        // Update the request so this render sees the new tokens, then the
        // response so the browser stores them.
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
        // Cache headers: a response carrying session cookies must not be cached.
        Object.entries(headers).forEach(([key, value]) => {
          response.headers.set(key, value);
        });
      },
    },
  });

  // Keep this call directly after createServerClient: it triggers the refresh.
  // A guarded path also needs the role, under the same single limit.
  const guarded = isGuardedPath(pathname);
  const viewer = guarded ? await readViewer(supabase) : await readClaims(supabase);
  closed = true;

  if (viewer === UNAVAILABLE) {
    // No redirect: pages and routes that need a role deny on this header. The
    // session cookies stay as they are, unless a refresh had already finished.
    request.headers.set(AUTH_UNAVAILABLE_HEADER, "1");
    const through = NextResponse.next({ request });
    const refreshed = response.cookies.getAll();
    refreshed.forEach((cookie) => through.cookies.set(cookie));
    if (refreshed.length > 0) through.headers.set("Cache-Control", "private, no-store");
    return through;
  }
  if (!guarded) return response;

  // On a guarded path this is the viewer, not the claims.
  const target = guardTarget(pathname, viewer as Viewer | null);
  if (!target) return response;

  const location = new URL(target === "masuk" ? "/masuk" : "/", request.url);
  if (target === "masuk") location.searchParams.set("next", pathname + search);
  const redirect = NextResponse.redirect(location);
  // Keep any refreshed session cookies, and never cache this answer.
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  redirect.headers.set("Cache-Control", "private, no-store");
  return redirect;
}

export const config = {
  // Every request except static files.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
