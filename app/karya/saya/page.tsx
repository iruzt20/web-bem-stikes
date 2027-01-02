import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Bingkai, Ditolak } from "@/components/karya/Bingkai";
import { DaftarSaya } from "@/components/karya/DaftarSaya";
import { FormKarya } from "@/components/karya/FormKarya";
import { GagalMuat } from "@/components/kegiatan/GagalMuat";
import { isUuid, ROLES } from "@/lib/admin/role-change";
import { requireRole } from "@/lib/auth/require-role";
import { bacaKategori, bacaSaya, tautanGambar } from "@/lib/karya/baca-saya";
import { tanggalPanjang } from "@/lib/waktu";

export const metadata: Metadata = { title: "Karya Saya | BEM KM STIKes Dharma Husada" };

const satu = (nilai: string | string[] | undefined) => (typeof nilai === "string" ? nilai : undefined);

export default async function HalamanKaryaSaya({ searchParams }: PageProps<"/karya/saya">) {
  const params = await searchParams;
  const edit = satu(params.edit);
  // Display check only: the API routes and RLS enforce access to every write.
  const access = await requireRole(ROLES);
  if (access.status === "guest") {
    const tujuan = edit && isUuid(edit) ? `/karya/saya?edit=${edit}` : "/karya/saya";
    redirect(`/masuk?next=${encodeURIComponent(tujuan)}`);
  }
  if (access.status !== "ok") {
    return (
      <Bingkai judul="Karya Saya" kembali="/karya">
        <Ditolak forbidden={access.status === "forbidden"} />
      </Bingkai>
    );
  }

  const { supabase, userId } = access;
  const karya = await bacaSaya(supabase, userId);
  const diubah = karya?.find((k) => k.id === edit && k.status === "menunggu");

  if (diubah) {
    const [kategori, gambarUrl] = await Promise.all([
      bacaKategori(supabase, diubah.category_id),
      diubah.media_path ? tautanGambar(supabase, diubah.media_path) : null,
    ]);
    return (
      <Bingkai judul="Ubah Karya" kembali="/karya/saya">
        {kategori ? (
          <FormKarya
            key={diubah.id}
            kategori={kategori}
            ubah={{
              id: diubah.id,
              categoryId: diubah.category_id,
              judul: diubah.judul,
              deskripsi: diubah.deskripsi,
              kontributor: diubah.kontributor,
              isiPuisi: diubah.isi_puisi ?? "",
              adaGambar: diubah.media_path !== null,
              gambarUrl,
            }}
          />
        ) : (
          <GagalMuat pesan="Form tidak dapat dimuat." />
        )}
      </Bingkai>
    );
  }

  return (
    <Bingkai judul="Karya Saya" kembali="/karya">
      {karya ? (
        <>
          {edit !== undefined && (
            <p role="alert" className="mt-4 text-body text-danger">Karya ini tidak ditemukan atau tidak bisa diubah.</p>
          )}
          <DaftarSaya
            pesanAwal={satu(params.pesan)}
            karya={karya.map((k) => ({
              id: k.id,
              judul: k.judul,
              status: k.status,
              alasan: k.alasan_penolakan,
              diperbarui: tanggalPanjang(k.updated_at),
            }))}
          />
        </>
      ) : (
        <GagalMuat pesan="Karya tidak dapat dimuat." />
      )}
    </Bingkai>
  );
}
