import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/auth/next-path";
import { createSupabaseServerClient } from "@/lib/supabase/server-session";

// Target of the link in the confirmation email. Verifying the token also signs
// the user in: the server client writes the session cookies.
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const tokenHash = params.get("token_hash");
  const type = params.get("type");
  let location = "/masuk?error=konfirmasi";

  if (tokenHash && (type === "email" || type === "signup")) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) location = safeNextPath(params.get("next"));
  }

  // A relative Location never depends on the Host header. The response carries
  // session cookies, so it must not be cached, and the token must not leak.
  return new NextResponse(null, {
    status: 303,
    headers: {
      Location: location,
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
