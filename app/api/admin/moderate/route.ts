import { verifyAdminAuthorization } from "../../../../lib/supabase/server";

// Aspirations only, until T3.3 and T4.1. Works are reviewed through
// /api/karya/[id]/review.
type ModerationRequest = {
  resource?: "aspirations";
  id?: string;
  status?: "approved" | "rejected";
  adminNote?: string;
};

export async function POST(request: Request) {
  const admin = await verifyAdminAuthorization(request.headers.get("authorization"));
  if (!admin) return Response.json({ error: "Akses admin diperlukan." }, { status: 401 });

  let body: ModerationRequest;
  try {
    body = await request.json() as ModerationRequest;
  } catch {
    return Response.json({ error: "Format permintaan tidak valid." }, { status: 400 });
  }

  if (!body.id || !body.status || body.resource !== "aspirations") {
    return Response.json({ error: "Data moderasi belum lengkap." }, { status: 400 });
  }

  const note = (body.adminNote || "").trim().slice(0, 2000);
  const { error } = await admin.serviceClient
    .from("aspirations")
    .update({ status: body.status, admin_note: note || null, reviewed_at: new Date().toISOString() })
    .eq("id", body.id);

  if (error) return Response.json({ error: "Status tidak berhasil diperbarui." }, { status: 500 });
  return Response.json({ statusUpdated: true, emailSent: false });
}
