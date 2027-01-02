import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache, Suspense } from "react";
import { Gambar } from "@/components/karya/Gambar";
import { MemuatKarya } from "@/components/karya/Memuat";
import { GagalMuat, HasilMuat } from "@/components/kegiatan/GagalMuat";
import { tautan } from "@/components/kegiatan/gaya";
import { Halaman } from "@/components/kegiatan/Halaman";
import { Panah } from "@/components/kegiatan/Panah";
import { bacaKarya } from "@/lib/karya/baca";

// One read for both the tab title and the page.
const karyaDari = cache(bacaKarya);

export async function generateMetadata({ params }: PageProps<"/karya/[id]">): Promise<Metadata> {
  const hasil = await karyaDari((await params).id);
  const judul = !hasil.ok ? "Detail Karya" : (hasil.data?.judul ?? "Karya tidak ditemukan");
  return { title: `${judul} | BEM KM STIKes Dharma Husada` };
}

const kembali = (
  <Link href="/karya" className={`gap-1.5 ${tautan}`}>
    <Panah bentuk="kembali" />
    Karya
  </Link>
);

async function Detail({ params }: { params: Promise<{ id: string }> }) {
  const hasil = await karyaDari((await params).id);
  if (!hasil.ok) {
    return (
      <>
        {kembali}
        <h1 className="sr-only">Detail karya</h1>
        <GagalMuat pesan="Karya tidak dapat dimuat." />
      </>
    );
  }
  const karya = hasil.data;
  if (!karya) notFound();

  return (
    <>
      {kembali}
      <HasilMuat label={karya.judul}>
        <article className="mt-4 max-w-3xl wrap-break-word">
          <h1 className="text-headline text-balance">{karya.judul}</h1>
          <p className="mt-1 text-label text-ink-muted">
            {karya.kategori} · {karya.kontributor}
          </p>
          {karya.gambar && (
            <div className="mt-6">
              <Gambar
                url={karya.gambar.url}
                alt={`${karya.judul}, karya ${karya.kontributor}`}
                className="h-auto w-auto max-w-full rounded-box border border-border lg:max-h-[80vh]"
                bisaMuatUlang
              />
            </div>
          )}
          {karya.isiPuisi && <p className="mt-6 max-w-[70ch] whitespace-pre-wrap text-body">{karya.isiPuisi}</p>}
          <p className="mt-8 max-w-[70ch] whitespace-pre-line border-t border-border pt-5 text-body text-ink-muted">
            {karya.deskripsi}
          </p>
        </article>
      </HasilMuat>
    </>
  );
}

export default function HalamanDetailKarya({ params }: PageProps<"/karya/[id]">) {
  return (
    <Halaman>
      <Suspense fallback={<MemuatKarya />}>
        <Detail params={params} />
      </Suspense>
    </Halaman>
  );
}
