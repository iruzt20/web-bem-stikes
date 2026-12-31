import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { GagalMuat } from "@/components/kegiatan/GagalMuat";
import { Halaman } from "@/components/kegiatan/Halaman";
import { Kelola } from "@/components/kegiatan/kelola/Kelola";
import { requireRole } from "@/lib/auth/require-role";
import { BEM_ROLES } from "@/lib/auth/roles";
import { bacaKelola } from "@/lib/kegiatan/baca-kelola";

export const metadata: Metadata = { title: "Kelola Kegiatan | BEM KM STIKes Dharma Husada" };

function Bingkai({ children }: { children: ReactNode }) {
  return (
    <Halaman>
      <h1 className="text-headline">Kelola Kegiatan</h1>
      {children}
    </Halaman>
  );
}

const satu = (nilai: string | string[] | undefined) => (typeof nilai === "string" ? nilai : undefined);

export default async function HalamanKelolaKegiatan({ searchParams }: PageProps<"/bem/kegiatan">) {
  // Display check only: the API routes and RLS enforce access to every write.
  const access = await requireRole(BEM_ROLES);
  if (access.status === "guest") redirect("/masuk?next=/bem/kegiatan");
  if (access.status !== "ok") {
    return (
      <Bingkai>
        <p role="alert" className="mt-4 text-body">
          {access.status === "forbidden"
            ? "Anda tidak berwenang membuka halaman ini."
            : "Layanan masuk sedang bermasalah. Coba muat ulang halaman."}
        </p>
      </Bingkai>
    );
  }

  const params = await searchParams;
  const data = await bacaKelola(access.supabase, {
    halaman: Math.max(1, Math.trunc(Number(satu(params.halaman))) || 1),
    edit: satu(params.edit),
    tampilkan: satu(params.tampilkan),
  });

  return (
    <Bingkai>
      {data ? <Kelola {...data} tampilkan={satu(params.tampilkan) ?? null} /> : <GagalMuat />}
    </Bingkai>
  );
}
