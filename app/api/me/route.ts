import { jsonData, jsonDenied } from "@/lib/api/responses";
import { getViewer } from "@/lib/auth/require-role";
import { UNAVAILABLE } from "@/lib/auth/viewer";

// The signed-in visitor's role, for the menu. Null for guests. It reveals only
// the caller's own role.
export async function GET() {
  const viewer = await getViewer();
  if (viewer === UNAVAILABLE) return jsonDenied("unavailable");
  return jsonData({ role: viewer?.role ?? null });
}
