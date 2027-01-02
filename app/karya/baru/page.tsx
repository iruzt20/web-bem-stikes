import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Bingkai, Ditolak } from "@/components/karya/Bingkai";
import { FormKarya } from "@/components/karya/FormKarya";
import { GagalMuat } from "@/components/kegiatan/GagalMuat";
import { ROLES } from "@/lib/admin/role-change";
import { requireRole } from "@/lib/auth/require-role";
import { bacaKategori } from "@/lib/karya/baca-saya";

export const metadata: Metadata = { title: "Kirim Karya | BEM KM STIKes Dharma Husada" };

export default async function HalamanKirimKarya() {
  // Display check only: the API routes and RLS enforce access to every write.
  const access = await requireRole(ROLES);
  if (access.status === "guest") redirect("/masuk?next=/karya/baru");
  const kategori = access.status === "ok" ? await bacaKategori(access.supabase) : null;

  return (
    <Bingkai judul="Kirim Karya" kembali="/karya">
      {access.status !== "ok" ? (
        <Ditolak forbidden={access.status === "forbidden"} />
      ) : !kategori ? (
        <GagalMuat pesan="Form tidak dapat dimuat." />
      ) : kategori.length === 0 ? (
        <p className="mt-4 text-body">Belum ada kategori karya yang dibuka.</p>
      ) : (
        <>
          <p className="mt-2 text-body text-ink-muted">Maksimal 5 karya per 24 jam.</p>
          <FormKarya kategori={kategori} />
        </>
      )}
    </Bingkai>
  );
}
