import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DaftarAgenda } from "@/components/kegiatan/DaftarAgenda";
import { tombol } from "@/components/kegiatan/gaya";
import { Halaman } from "@/components/kegiatan/Halaman";
import { Memuat } from "@/components/kegiatan/Memuat";
import { Panah } from "@/components/kegiatan/Panah";
import { bulanAktif, geserBulan } from "@/lib/kegiatan/bulan";
import { namaBulan, tanggalWib } from "@/lib/waktu";

async function bacaParameter(searchParams: PageProps<"/kegiatan">["searchParams"]) {
  const now = Date.now();
  const sekarang = tanggalWib(new Date(now).toISOString()).slice(0, 7);
  return { now, sekarang, bulan: bulanAktif((await searchParams).bulan, sekarang) };
}

export async function generateMetadata({ searchParams }: PageProps<"/kegiatan">): Promise<Metadata> {
  const { bulan } = await bacaParameter(searchParams);
  return { title: `Kalender ${namaBulan(bulan)} | BEM KM STIKes Dharma Husada` };
}

export default async function HalamanKalender({ searchParams }: PageProps<"/kegiatan">) {
  const { now, sekarang, bulan } = await bacaParameter(searchParams);
  const bulanIni = bulan !== sekarang && (
    <Link href="/kegiatan" className={tombol}>Bulan ini</Link>
  );

  return (
    <Halaman>
      <h1 className="text-headline">Kalender Kegiatan</h1>
      <div className="mt-2 flex flex-col gap-4 border-b border-border pb-5 md:flex-row md:items-center md:justify-between">
        <h2 className="text-title">{namaBulan(bulan)}</h2>
        <nav aria-label="Pilih bulan" className="flex gap-2">
          {/* "Bulan ini" sits where it cannot move the arrows: left of them on
              wide screens, right of them on narrow ones. Only one is rendered
              visibly, so the focus order matches the screen. */}
          <span className="hidden md:contents">{bulanIni}</span>
          <Link href={`/kegiatan?bulan=${geserBulan(bulan, -1)}`} aria-label="Bulan sebelumnya" className={`min-w-11 ${tombol}`}>
            <Panah bentuk="kiri" />
            <span aria-hidden="true" className="ml-2 hidden md:inline">Sebelumnya</span>
          </Link>
          <Link href={`/kegiatan?bulan=${geserBulan(bulan, 1)}`} aria-label="Bulan berikutnya" className={`min-w-11 ${tombol}`}>
            <span aria-hidden="true" className="mr-2 hidden md:inline">Berikutnya</span>
            <Panah bentuk="kanan" />
          </Link>
          <span className="contents md:hidden">{bulanIni}</span>
        </nav>
      </div>
      {/* Keyed so the skeleton shows again when the month changes. */}
      <Suspense key={bulan} fallback={<Memuat />}>
        <DaftarAgenda bulan={bulan} sekarang={sekarang} now={now} />
      </Suspense>
    </Halaman>
  );
}
