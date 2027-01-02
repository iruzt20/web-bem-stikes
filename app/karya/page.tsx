import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DaftarKarya } from "@/components/karya/DaftarKarya";
import { MemuatDaftar } from "@/components/karya/Memuat";
import { tautan, tombolUtama } from "@/components/kegiatan/gaya";
import { Halaman } from "@/components/kegiatan/Halaman";
import { nomorHalaman } from "@/lib/karya/tampil";

export const metadata: Metadata = { title: "Karya Mahasiswa | BEM KM STIKes Dharma Husada" };

export default async function HalamanKarya({ searchParams }: PageProps<"/karya">) {
  const halaman = nomorHalaman((await searchParams).halaman);
  return (
    <Halaman>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-border pb-5">
        <h1 className="text-headline">Karya Mahasiswa</h1>
        {/* Shown to everyone: this page reads no session. Guests are asked to sign in. */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link href="/karya/saya" className={tautan}>Karya saya</Link>
          <Link href="/karya/baru" className={tombolUtama}>Kirim karya</Link>
        </div>
      </div>
      {/* Keyed so the skeleton shows again when the page changes. */}
      <Suspense key={halaman} fallback={<MemuatDaftar />}>
        <DaftarKarya halaman={halaman} />
      </Suspense>
    </Halaman>
  );
}
