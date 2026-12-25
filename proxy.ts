import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { guardTarget, isGuardedPath } from "@/lib/auth/roles";
import { readViewer } from "@/lib/auth/viewer";
import type { Database } from "@/types/database";

// Verifies and refreshes the session cookie on every request. On /admin and
// /bem it also redirects the display of visitors who have no use for the page.
// It authorizes nothing: access is enforced by RLS and RPC.
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return NextResponse.next({ request });

  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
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
  await supabase.auth.getClaims();

  const { pathname, search } = request.nextUrl;
  if (!isGuardedPath(pathname)) return response;

  const target = guardTarget(pathname, await readViewer(supabase));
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
