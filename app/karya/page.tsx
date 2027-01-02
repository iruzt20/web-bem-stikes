import type { Metadata } from "next";
import { Suspense } from "react";
import { DaftarKarya } from "@/components/karya/DaftarKarya";
import { MemuatDaftar } from "@/components/karya/Memuat";
import { Halaman } from "@/components/kegiatan/Halaman";
import { nomorHalaman } from "@/lib/karya/tampil";

export const metadata: Metadata = { title: "Karya Mahasiswa | BEM KM STIKes Dharma Husada" };

export default async function HalamanKarya({ searchParams }: PageProps<"/karya">) {
  const halaman = nomorHalaman((await searchParams).halaman);
  return (
    <Halaman>
      <h1 className="border-b border-border pb-5 text-headline">Karya Mahasiswa</h1>
      {/* Keyed so the skeleton shows again when the page changes. */}
      <Suspense key={halaman} fallback={<MemuatDaftar />}>
        <DaftarKarya halaman={halaman} />
      </Suspense>
    </Halaman>
  );
}
