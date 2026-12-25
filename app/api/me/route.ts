import { jsonData } from "@/lib/api/responses";
import { getViewer } from "@/lib/auth/require-role";

// The signed-in visitor's role, for the menu. Null for guests. It reveals only
// the caller's own role.
export async function GET() {
  const viewer = await getViewer();
  return jsonData({ role: viewer?.role ?? null });
}
